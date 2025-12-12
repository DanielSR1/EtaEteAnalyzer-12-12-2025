"""
URL configuration for EtaEteAnalyzer project.

The `urlpatterns` list routes URLs to views. For more information please see:
    https://docs.djangoproject.com/en/5.2/topics/http/urls/
Examples:
Function views
    1. Add an import:  from my_app import views
    2. Add a URL to urlpatterns:  path('', views.home, name='home')
Class-based views
    1. Add an import:  from other_app.views import Home
    2. Add a URL to urlpatterns:  path('', Home.as_view(), name='home')
Including another URLconf
    1. Import the include() function: from django.urls import include, path
    2. Add a URL to urlpatterns:  path('blog/', include('blog.urls'))
"""
from django.contrib import admin
from django.urls import path
from . import views
from django.conf import settings
from django.conf.urls.static import static


urlpatterns = [
    path('admin/', admin.site.urls), 
    path('', views.index, name='index'), 
    path('entrada_dados', views.entrada_dados, name='entrada_dados'),
    path('dqo', views.entrada_dqo, name='entrada_dqo'),
    path('ph', views.ph, name='entrada_ph'),
    path('dashboard_ph', views.dashboard_ph, name='dashboard_ph'),
    path('dashboard_dqo', views.dashboard_dqo, name='dashboard_dqo'),
    path("api/ph-registros/", views.api_ph_registros, name="api_ph_registros"),
    path('salvar_ph', views.ph, name='salvar_ph'),
    path("api/dqo-registros/", views.api_dqo_registros, name="api_dqo_registros"),
    path('dqo/salvar/', views.salvar_dqo, name='salvar_dqo'),
]
