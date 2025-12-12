from django.db import models

class DQORegistro(models.Model):
    dqo_value = models.FloatField()
    measurement_date = models.DateField()
    observations = models.TextField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)



# class DQO(models.Model):
#     valor = models.FloatField()
#     data = models.DateField()

#     class Meta:
#         ordering = ['-data']

#     def __str__(self):
#         return f"DQO {self.valor} mg/L - {self.data}"


class PH(models.Model):
    valor = models.FloatField()
    data = models.DateField()

    class Meta:
        ordering = ['-data']

    def __str__(self):
        return f"pH {self.valor} - {self.data}"

class PHRegistro(models.Model):
    ph_valor = models.FloatField()
    data_medicao = models.DateField()
    observacoes = models.TextField(blank=True, null=True)

    def __str__(self):
        return f"{self.data_medicao} - PH: {self.ph_valor}"
