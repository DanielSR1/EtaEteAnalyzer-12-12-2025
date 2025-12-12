import pandas as pd
from django.core.management.base import BaseCommand
from EtaEteAnalyzer.models import DQORegistro   # <-- AJUSTE CORRETO

class Command(BaseCommand):
    help = "Importa dados DQO a partir de uma planilha Excel (colunas DATA e SAÍDA)"

    def add_arguments(self, parser):
        parser.add_argument("arquivo", type=str, help="Caminho do arquivo Excel")

    def handle(self, *args, **options):
        arquivo = options["arquivo"]

        self.stdout.write(f"Lendo arquivo: {arquivo}")

        df = pd.read_excel(arquivo)

        # Normaliza nomes
        df.columns = [col.strip().lower() for col in df.columns]

        # Detecta coluna SAÍDA com ou sem acento
        col_saida = "saída" if "saída" in df.columns else "saida"

        if "data" not in df.columns or col_saida not in df.columns:
            self.stderr.write(self.style.ERROR("Erro: colunas 'DATA' e 'SAÍDA' são obrigatórias"))
            return

        registros_criados = 0

        for _, row in df.iterrows():
            data = row["data"]
            valor = row[col_saida]

            DQORegistro.objects.create(
                measurement_date=data,
                dqo_value=valor,
                observations=None
            )
            registros_criados += 1

        self.stdout.write(self.style.SUCCESS(
            f"Importação concluída! {registros_criados} registros adicionados."
        ))
