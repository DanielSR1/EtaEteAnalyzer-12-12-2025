    moment.locale('pt-br');

    let phLineChart = null;
    let phDistributionChart = null;
    let phBarChart = null;
    let phData = [];

    // Normaliza possíveis formatos de campos vindos da API
    function normalizeRecord(r) {
        // aceita vários nomes: ph_valor, valor_ph, valor, data_medicao, data_hora, measurement_date
        const valor = (r.ph_valor ?? r.valor_ph ?? r.valor ?? r.ph ?? r.valor_ph_alt);
        const data = (r.data_medicao ?? r.data_hora ?? r.measurement_date ?? r.data ?? r.date ?? r.created_at);
        return {
            id: r.id ?? null,
            ph_valor: (valor !== undefined && valor !== null) ? parseFloat(valor) : null,
            data_medicao: data
        };
    }

    async function fetchPhData(filterType, filterValue) {
        try {
            const apiUrl = `/api/ph-registros/?filter_type=${encodeURIComponent(filterType)}&filter_value=${encodeURIComponent(filterValue)}`;
            const res = await fetch(apiUrl);
            if (!res.ok) {
                console.error('Erro na resposta da API', res.status);
                return [];
            }
            const data = await res.json();
            // normaliza
            return data.map(d => normalizeRecord(d)).filter(x => x.ph_valor !== null && x.data_medicao);
        } catch (err) {
            console.error('Erro ao buscar dados:', err);
            return [];
        }
    }

    function classifyPh(ph) {
        if (ph >= 6.5 && ph <= 8.5) return { class: 'ideal', label: 'Ideal' };
        if (ph >= 6.0 && ph <= 9.0) return { class: 'acceptable', label: 'Aceitável' };
        return { class: 'alert', label: 'Alerta' };
    }

    function updateStatistics(data) {
        const total = data.length;
        document.getElementById('totalRegistros').textContent = total;

        if (total === 0) {
            document.getElementById('phMedio').textContent = '0.00';
            document.getElementById('phMaximo').textContent = '0.00';
            document.getElementById('phMinimo').textContent = '0.00';
            return;
        }

        const values = data.map(d => d.ph_valor);
        const sum = values.reduce((a,b) => a + b, 0);
        document.getElementById('phMedio').textContent = (sum/values.length).toFixed(2);
        document.getElementById('phMaximo').textContent = Math.max(...values).toFixed(2);
        document.getElementById('phMinimo').textContent = Math.min(...values).toFixed(2);
    }

    function updateLineChart(data) {
        const sorted = data.slice().sort((a,b) => new Date(a.data_medicao) - new Date(b.data_medicao));
        const labels = sorted.map(d => moment(d.data_medicao).format('DD/MM HH:mm'));
        const values = sorted.map(d => d.ph_valor);

        if (phLineChart) phLineChart.destroy();

        const ctx = document.getElementById('phLineChart').getContext('2d');
        const showLimits = document.getElementById('showLimits').checked;

        const datasets = [{
            label: 'pH',
            data: values,
            borderColor: '#0d6efd',
            backgroundColor: 'rgba(13,110,253,0.08)',
            tension: 0.35,
            fill: true
        }];

        if (showLimits && values.length) {
            datasets.push({
                label: 'Limite Superior (8.5)',
                data: Array(values.length).fill(8.5),
                borderColor: '#dc3545',
                borderDash: [6,4],
                pointRadius: 0,
                fill: false
            });
            datasets.push({
                label: 'Limite Inferior (6.5)',
                data: Array(values.length).fill(6.5),
                borderColor: '#dc3545',
                borderDash: [6,4],
                pointRadius: 0,
                fill: false
            });
        }

        phLineChart = new Chart(ctx, {
            type: 'line',
            data: { labels, datasets },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                    y: {
                        min: 0,
                        suggestedMin: 5,
                        suggestedMax: 10,
                        title: { display: true, text: 'pH' }
                    }
                },
                plugins: { tooltip: { mode:'index', intersect:false }, legend:{position:'top'} }
            }
        });
    }

    function updateDistributionChart(data) {
        const values = data.map(d => d.ph_valor);
        const ranges = { 'Ácido (<6.5)':0, 'Ideal (6.5-8.5)':0, 'Alcalino (>8.5)':0 };
        values.forEach(v => {
            if (v < 6.5) ranges['Ácido (<6.5)']++;
            else if (v <= 8.5) ranges['Ideal (6.5-8.5)']++;
            else ranges['Alcalino (>8.5)']++;
        });

        if (phDistributionChart) phDistributionChart.destroy();
        const ctx = document.getElementById('phDistributionChart').getContext('2d');
        phDistributionChart = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: Object.keys(ranges),
                datasets: [{ data: Object.values(ranges), backgroundColor: ['#ffc107','#198754','#dc3545'] }]
            },
            options: { responsive:true, maintainAspectRatio:false, plugins:{legend:{position:'bottom'}} }
        });
    }

    function updateBarChart(data) {
        // média diária
        const daily = {};
        data.forEach(d => {
            const day = moment(d.data_medicao).format('DD/MM/YYYY');
            if (!daily[day]) daily[day] = { sum:0, count:0 };
            daily[day].sum += d.ph_valor;
            daily[day].count++;
        });
        const labels = Object.keys(daily).sort((a,b) => moment(a,'DD/MM/YYYY') - moment(b,'DD/MM/YYYY'));
        const values = labels.map(l => (daily[l].sum / daily[l].count).toFixed(2));

        if (phBarChart) phBarChart.destroy();
        const ctx = document.getElementById('phBarChart').getContext('2d');
        phBarChart = new Chart(ctx, {
            type: 'bar',
            data: { labels, datasets: [{ label:'pH Médio Diário', data: values, backgroundColor:'#0d6efd' }] },
            options: { responsive:true, maintainAspectRatio:false, scales:{ y:{ suggestedMin:5, suggestedMax:10 } }, plugins:{legend:{display:false}} }
        });
    }

    function updateTable(data) {
        const tbody = document.getElementById('phTableBody');
        tbody.innerHTML = '';
        const recent = data.slice().sort((a,b) => new Date(b.data_medicao) - new Date(a.data_medicao)).slice(0,10);
        recent.forEach(r => {
            const cls = classifyPh(r.ph_valor);
            const badge = `<span class="badge-ph ${cls.class}">${cls.label}</span>`;
            const tr = document.createElement('tr');
            tr.innerHTML = `<td>${r.id ?? ''}</td><td><strong>${r.ph_valor.toFixed(2)}</strong></td><td>${moment(r.data_medicao).format('DD/MM/YYYY HH:mm')}</td><td>${badge}</td>`;
            tbody.appendChild(tr);
        });
    }

    async function updateDashboard() {
        const filterType = document.getElementById('filterType').value;
        let filterValue = '';

        if (filterType === 'day') filterValue = document.getElementById('dayFilter').value;
        else if (filterType === 'month') filterValue = document.getElementById('monthFilter').value;
        else if (filterType === 'year') filterValue = document.getElementById('yearFilter').value;
        else filterValue = document.getElementById('daterange').value.replace(' - ', '|');

        phData = await fetchPhData(filterType, filterValue);

        // atualiza horário de última atualização
        document.getElementById('lastUpdate').textContent = moment().format('DD/MM/YYYY HH:mm:ss');

        updateStatistics(phData);
        updateLineChart(phData);
        updateDistributionChart(phData);
        updateBarChart(phData);
        updateTable(phData);
    }

    // inicializações UI
    document.getElementById('sidebarCollapse').addEventListener('click', function(){
        document.getElementById('sidebar').classList.toggle('sidebar-collapsed');
        document.getElementById('content').classList.toggle('content-expanded');
    });

    document.getElementById('filterType').addEventListener('change', function() {
        const t = this.value;
        document.getElementById('dayFilterContainer').style.display = t === 'day' ? 'block' : 'none';
        document.getElementById('monthFilterContainer').style.display = t === 'month' ? 'block' : 'none';
        document.getElementById('yearFilterContainer').style.display = t === 'year' ? 'block' : 'none';
        document.getElementById('customFilterContainer').style.display = t === 'custom' ? 'block' : 'none';
    });

    document.getElementById('applyFilter').addEventListener('click', updateDashboard);
    document.getElementById('refreshTable').addEventListener('click', updateDashboard);
    document.getElementById('showLimits').addEventListener('change', () => updateLineChart(phData));

    // DateRangePicker init
    $('#daterange').daterangepicker({
        locale: {
            format: 'DD/MM/YYYY',
            applyLabel: 'Aplicar',
            cancelLabel: 'Cancelar',
            fromLabel: 'De',
            toLabel: 'Até',
            customRangeLabel: 'Personalizado',
            daysOfWeek: ['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'],
            monthNames: ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'],
            firstDay: 0
        },
        opens: 'left'
    });

    // valores padrão
    document.getElementById('dayFilter').valueAsDate = new Date();
    document.getElementById('monthFilter').value = moment().format('YYYY-MM');
    document.getElementById('yearFilter').value = moment().format('YYYY');

    // carregamento inicial
    (async () => {
        await updateDashboard();
    })();