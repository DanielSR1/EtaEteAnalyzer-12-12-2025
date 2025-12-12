moment.locale('pt-br');

let dqoLineChart = null;
let dqoDistributionChart = null;
let dqoBarChart = null;

/* NORMALIZA DADOS */
function normalizeRecord(record) {
    return {
        id: record.id,                     // <-- RESTAURE O ID 🟢
        dqo_valor: Number(record.dqo_value),
        data_medicao: record.measurement_date
    };
}

/* BUSCA DADOS */
async function fetchDqoData(filterType, filterValue) {
    const url = `/api/dqo-registros/?filter_type=${filterType}&filter_value=${filterValue}`;
    const response = await fetch(url);
    const data = await response.json();
    return data.map(normalizeRecord);
}

/* CLASSIFICAÇÃO */
function classifyDqo(v) {
    if (v <= 120) return { label:"Ótimo", class:"ideal" };
    if (v <= 180) return { label:"Aceitável", class:"acceptable" };
    return { label:"Crítico", class:"alert" };
}

/* ======= ESTATÍSTICAS ======= */
function updateStatistics(data) {
    document.getElementById("totalRegistros").textContent = data.length;

    if (data.length === 0) {
        document.getElementById("dqoMedia").textContent = 0;
        document.getElementById("dqoMaximo").textContent = 0;
        document.getElementById("dqoMinimo").textContent = 0;
        return;
    }

    const valores = data.map(x => x.dqo_valor);

    document.getElementById("dqoMedia").textContent =
        (valores.reduce((a,b)=>a+b)/valores.length).toFixed(1);

    document.getElementById("dqoMaximo").textContent = Math.max(...valores);
    document.getElementById("dqoMinimo").textContent = Math.min(...valores);
}

/* ======= GRÁFICO DE LINHA ======= */
function updateLineChart(data) {
    const sorted = data.sort((a,b) => new Date(a.data_medicao) - new Date(b.data_medicao));

    const labels = sorted.map(r => moment(r.data_medicao).format("DD/MM HH:mm"));
    const valores = sorted.map(r => r.dqo_valor);

    if (dqoLineChart) dqoLineChart.destroy();

    dqoLineChart = new Chart(document.getElementById("dqoLineChart"), {
        type: "line",
        data: {
            labels,
            datasets: [{
                label:"DQO (mg/L)",
                data: valores,
                borderColor:"#0d6efd",
                fill:true,
                tension:0.2
            }]
        },
        options:{ responsive:true, maintainAspectRatio:false }
    });
}

/* ======= PIZZA ======= */
function updateDistributionChart(data) {
    const dist = { "Ótimo (≤120)":0, "Aceitável (121-180)":0, "Crítico (>180)":0 };

    data.forEach(d => {
        if (d.dqo_valor <= 120) dist["Ótimo (≤120)"]++;
        else if (d.dqo_valor <= 180) dist["Aceitável (121-180)"]++;
        else dist["Crítico (>180)"]++;
    });

    if (dqoDistributionChart) dqoDistributionChart.destroy();

    dqoDistributionChart = new Chart(document.getElementById("dqoDistributionChart"), {
        type:"doughnut",
        data:{
            labels:Object.keys(dist),
            datasets:[{
                data:Object.values(dist),
                backgroundColor:["#198754","#ffc107","#dc3545"]
            }]
        },
        options:{ responsive:true, maintainAspectRatio:false }
    });
}

/* ======= BARRAS ======= */
function updateBarChart(data) {
    const groups = {};

    data.forEach(d => {
        const dia = moment(d.data_medicao).format("DD/MM/YYYY");
        if (!groups[dia]) groups[dia] = [];
        groups[dia].push(d.dqo_valor);
    });

    const labels = Object.keys(groups);
    const values = labels.map(k => 
        (groups[k].reduce((a,b)=>a+b)/groups[k].length).toFixed(1)
    );

    if (dqoBarChart) dqoBarChart.destroy();

    dqoBarChart = new Chart(document.getElementById("dqoBarChart"), {
        type:"bar",
        data:{ labels, datasets:[{ data:values }] },
        options:{ responsive:true, maintainAspectRatio:false }
    });
}

/* ======= TABELA ======= */
function updateTable(data) {
    const tbody = document.getElementById("dqoTableBody");
    tbody.innerHTML = "";

    const sorted = data.sort((a,b)=> new Date(b.data_medicao) - new Date(a.data_medicao));

    sorted.slice(0, 20).forEach(r => {
        const cls = classifyDqo(r.dqo_valor);

        tbody.innerHTML += `
            <tr>
                <td>${r.id}</td>
                <td>${r.dqo_valor}</td>
                <td>${moment(r.data_medicao).format("DD/MM/YYYY HH:mm")}</td>
                <td><span class="badge badge-dqo ${cls.class}">${cls.label}</span></td>
            </tr>`;
    });
}


/* ======= MOSTRAR/OCULTAR CAMPOS ======= */
function toggleFilterInputs(type) {
    document.getElementById("dayFilterContainer").style.display = (type === "day") ? "block" : "none";
    document.getElementById("monthFilterContainer").style.display = (type === "month") ? "block" : "none";
    document.getElementById("yearFilterContainer").style.display = (type === "year") ? "block" : "none";
    document.getElementById("customFilterContainer").style.display = (type === "custom") ? "block" : "none";
}

toggleFilterInputs(document.getElementById("filterType").value);

document.getElementById("filterType").addEventListener("change", function() {
    toggleFilterInputs(this.value);
});

/* ======= CARREGAR DADOS ======= */
async function loadData() {
    const filterType = document.getElementById("filterType").value;

    let filterValue = "";
    if (filterType === "day") filterValue = document.getElementById("dayFilter").value;
    if (filterType === "month") filterValue = document.getElementById("monthFilter").value;
    if (filterType === "year") filterValue = document.getElementById("yearFilter").value;
    if (filterType === "custom") filterValue = document.getElementById("daterange").value;

    const data = await fetchDqoData(filterType, filterValue);

    updateStatistics(data);
    updateLineChart(data);
    updateDistributionChart(data);
    updateBarChart(data);
    updateTable(data);
}

/* ======= BOTÕES RÁPIDOS ======= */
document.querySelectorAll(".quickRange").forEach(btn => {
    btn.addEventListener("click", () => {
        const range = btn.dataset.range;

        let start;
        let end = moment().format("DD/MM/YYYY");

        if (range === "today") {
            start = moment().format("DD/MM/YYYY");
        } else if (range === "month") {
            start = moment().startOf("month").format("DD/MM/YYYY");
        } else {
            start = moment().subtract(Number(range), "days").format("DD/MM/YYYY");
        }

        document.getElementById("daterange").value = `${start} - ${end}`;
        loadData();
    });
});

/* BOTÕES */
document.getElementById("applyFilter").onclick = loadData;

/* ======= AJUSTE DO MÊS VAZIO ======= */
document.addEventListener("DOMContentLoaded", () => {
    const monthInput = document.getElementById("monthFilter");
    if (monthInput && !monthInput.value) {
        const now = new Date();
        const mes = String(now.getMonth() + 1).padStart(2, "0");
        const ano = now.getFullYear();
        monthInput.value = `${ano}-${mes}`;
    }
});

/* CARREGAMENTO INICIAL */
loadData();
