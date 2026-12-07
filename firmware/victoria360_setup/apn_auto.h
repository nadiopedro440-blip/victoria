#pragma once
#include <Arduino.h>

// Operadoras de Angola, pelo MCC+MNC do cartao (primeiros 5 digitos do IMSI).
// Confirmar os APN com a operadora.
struct OpAngola { const char* plmn; const char* nome; const char* apn; };
static const OpAngola OPS_AO[] = {
  { "63102", "Unitel",   "internet.unitel.co.ao" },
  { "63105", "Africell", "INTERNET" },
  { "63104", "Movicel",  "internet" },
};

static const OpAngola* operadoraPorImsi(const String& imsi) {
  if (imsi.length() < 5) return nullptr;
  String plmn = imsi.substring(0, 5);
  for (size_t i = 0; i < sizeof(OPS_AO) / sizeof(OPS_AO[0]); i++)
    if (plmn == OPS_AO[i].plmn) return &OPS_AO[i];
  return nullptr;
}