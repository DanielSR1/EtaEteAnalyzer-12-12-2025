from django.shortcuts import render, redirect
from django.contrib import messages
from django.http import JsonResponse
from .models import PHRegistro, DQORegistro, PH
from django.forms.models import model_to_dict
from django.http import HttpResponse
from django.http import HttpResponseBadRequest
from django.utils.dateparse import parse_date
from datetime import datetime


# =======================
# PÁGINAS PRINCIPAIS
# =======================
def index(request):
    return render(request, 'index.html')


def entrada_dados(request):
    return render(request, 'entrada_dados.html')


def dashboard_ph(request):
    return render(request, 'dashboard_ph.html')


# =======================
# FORM PARA INSERIR DQO REGISTRO (DQORegistro)
# =======================
def entrada_dqo(request):
    if request.method == "POST":
        dqo_value = request.POST.get("dqo_value")
        measurement_date = request.POST.get("measurement_date")
        observations = request.POST.get("observations", "")

        if not dqo_value or not measurement_date:
            messages.error(request, "Preencha todos os campos obrigatórios!")
            return redirect("entrada_dqo")

        try:
            measurement_date_obj = datetime.strptime(measurement_date, "%Y-%m-%d").date()
        except:
            messages.error(request, "Data inválida!")
            return redirect("entrada_dqo")

        duplicados = DQORegistro.objects.filter(measurement_date=measurement_date_obj)
        if duplicados.count() > 1:
            duplicados.exclude(id=duplicados.first().id).delete()

        registro, created = DQORegistro.objects.update_or_create(
            measurement_date=measurement_date_obj,
            defaults={
                "dqo_value": float(dqo_value),
                "observations": observations
            }
        )

        if created:
            messages.success(request, "Registro de DQO criado com sucesso!")
        else:
            messages.success(request, "Registro existente atualizado com sucesso!")

        return redirect("entrada_dqo")

    return render(request, "entrada_dqo.html")


# =======================
# DASHBOARD DQO
# =======================
def dashboard_dqo(request):
    registros = DQORegistro.objects.order_by("-measurement_date")
    return render(request, "index.html", {"registros": registros})


# =======================
# SALVAR DQO SIMPLES
# =======================
def salvar_dqo(request):
    if request.method == "POST":
        valor = request.POST.get("dqo_value")
        data_str = request.POST.get("measurement_date")
        obs = request.POST.get("observations", "")

        if not data_str or not isinstance(data_str, str):
            return redirect("entrada_dqo")

        data = parse_date(data_str)
        if data is None:
            return redirect("entrada_dqo")

        DQORegistro.objects.filter(measurement_date=data).delete()

        DQORegistro.objects.create(
            dqo_value=valor,
            measurement_date=data,
            observations=obs
        )

        return redirect("index")


# =======================
# SALVAR pH (PHRegistro) — AGORA ACEITA VÁRIAS MEDIÇÕES POR DIA
# =======================
def ph(request):
    if request.method == "POST":
        ph_valor = request.POST.get("PH_value")
        data_medicao = request.POST.get("measurement_date")
        observacoes = request.POST.get("observations", "")

        if not ph_valor or not data_medicao:
            return render(request, "entrada_ph.html", {
                "error": "Campos obrigatórios ausentes."
            })

        # Converter data corretamente
        try:
            data_obj = datetime.strptime(data_medicao, "%Y-%m-%d").date()
        except:
            messages.error(request, "Data inválida!")
            return redirect("entrada_ph")

        # 👉 Agora sempre cria um novo registro sem apagar os existentes
        PHRegistro.objects.create(
            ph_valor=float(ph_valor),
            data_medicao=data_obj,
            observacoes=observacoes
        )

        messages.success(request, "Registro de pH salvo com sucesso!")
        return redirect("entrada_ph")

    return render(request, "entrada_ph.html")


# =======================
# SALVAR pH SIMPLES (Model PH)
# =======================
def salvar_ph(request):
    if request.method == "POST":
        valor = request.POST.get("valor")
        data = request.POST.get("data")

        PH.objects.create(valor=valor, data=data)

        messages.success(request, "pH salvo com sucesso!")
        return redirect("salvar_ph")

    return render(request, "salvar_ph.html")


# =======================
# API PH REGISTROS
# =======================
def api_ph_registros(request):
    filter_type = request.GET.get("filter_type", "month")
    filter_value = request.GET.get("filter_value", "")

    qs = PHRegistro.objects.all().order_by("-data_medicao")

    if filter_type == "day":
        qs = qs.filter(data_medicao=filter_value)

    elif filter_type == "month":
        ano, mes = filter_value.split("-")
        qs = qs.filter(data_medicao__year=ano, data_medicao__month=mes)

    elif filter_type == "year":
        qs = qs.filter(data_medicao__year=filter_value)

    elif filter_type == "custom":
        inicio, fim = filter_value.split("|")
        qs = qs.filter(data_medicao__range=[inicio, fim])

    data = [
        {
            "ph_valor": obj.ph_valor,
            "data_medicao": obj.data_medicao.strftime("%Y-%m-%d"),
            "observacoes": obj.observacoes,
        }
        for obj in qs
    ]

    return JsonResponse(data, safe=False)


# =======================
# API DQO REGISTROS
# =======================
def api_dqo_registros(request):
    filter_type = request.GET.get("filter_type", "month")
    filter_value = request.GET.get("filter_value", "").strip()

    qs = DQORegistro.objects.all().order_by("-measurement_date")

    if not filter_value:
        data = [
            {
                "id": obj.id,
                "dqo_value": obj.dqo_value,
                "measurement_date": obj.measurement_date.strftime("%Y-%m-%d"),
                "observacoes": obj.observations,
            }
            for obj in qs
        ]
        return JsonResponse(data, safe=False)

    if filter_type == "day":
        qs = qs.filter(measurement_date=filter_value)

    elif filter_type == "month":
        try:
            ano, mes = filter_value.split("-")
            qs = qs.filter(measurement_date__year=ano, measurement_date__month=mes)
        except ValueError:
            pass

    elif filter_type == "year":
        qs = qs.filter(measurement_date__year=filter_value)

    elif filter_type == "custom":
        try:
            inicio, fim = filter_value.split("|")
            qs = qs.filter(measurement_date__range=[inicio, fim])
        except ValueError:
            pass

    data = [
        {
            "id": obj.id,
            "dqo_value": obj.dqo_value,
            "measurement_date": obj.measurement_date.strftime("%Y-%m-%d"),
            "observacoes": obj.observations,
        }
        for obj in qs
    ]

    return JsonResponse(data, safe=False)
