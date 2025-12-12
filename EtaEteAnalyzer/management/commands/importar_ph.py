import pandas as pd
from django.core.management.base import BaseCommand
from EtaEteAnalyzer.models import PHRegistro  # <-- ALTERE para o modelo do PH
from datetime import datetime

class Command(BaseCommand):
    help = "Importa dados de um Excel para o modelo PHRegistro"

    def add_arguments(self, parser):
        parser.add_argument("arquivo", type=str, help="Caminho completo do arquivo Excel")

    def handle(self, *args, **options):
        caminho = options["arquivo"]
        print(f"Lendo arquivo: {caminho}")

        try:
            df = pd.read_excel(caminho)
        except Exception as e:
            print(f"Erro ao abrir Excel: {e}")
            return

        # Padroniza nomes das colunas
        df.columns = [str(c).strip().lower() for c in df.columns]

        # Valida colunas obrigatórias
        if "data" not in df.columns or "saida" not in df.columns:
            print("Erro: Excel deve ter colunas 'Data' e 'Saída'")
            return

        total = 0

        for idx, row in df.iterrows():
            data_valor = row.get("data")
            ph_valor = row.get("saida")
            obs = row.get("obs", "")

            # ========= TRATA DATA =========
            if pd.isna(data_valor):
                print(f"[Linha {idx}] Ignorada: data vazia")
                continue

            try:
                data_convertida = pd.to_datetime(data_valor, dayfirst=True).date()
            except Exception:
                print(f"[Linha {idx}] Ignorada: data inválida -> {data_valor}")
                continue

            # ========= TRATA PH =========
            if pd.isna(ph_valor):
                print(f"[Linha {idx}] Ignorada: pH vazio")
                continue

            if isinstance(ph_valor, str):
                ph_valor = ph_valor.replace(",", ".").strip()

            # Converte para float
            try:
                ph_float = float(ph_valor)
            except:
                print(f"[Linha {idx}] Ignorada: pH inválido -> {ph_valor}")
                continue

            # ========= SALVA NO BANCO =========
            PHRegistro.objects.create(
                ph_value=ph_float,
                measurement_date=data_convertida,
                observations=obs if not pd.isna(obs) else ""
            )

            total += 1

        print(f"Importação concluída! Registros importados: {total}")
