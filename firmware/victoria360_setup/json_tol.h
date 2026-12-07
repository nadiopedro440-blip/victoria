#pragma once
#include <Arduino.h>

// Le um campo de um JSON simples, com ou sem espacos a seguir aos dois pontos.
// O PostgREST devolve {"chave": "...", "dispositivo": "..."} (com espacos) nas funcoes que devolvem jsonb.
static String jsonTol(const String& j, const char* campo) {
  String k = String("\"") + campo + "\"";
  int i = j.indexOf(k);
  if (i < 0) return "";
  i += k.length();
  int n = j.length();
  while (i < n && (j[i] == ' ' || j[i] == '\t' || j[i] == '\r' || j[i] == '\n')) i++;
  if (i >= n || j[i] != ':') return "";
  i++;
  while (i < n && (j[i] == ' ' || j[i] == '\t' || j[i] == '\r' || j[i] == '\n')) i++;
  if (i >= n) return "";
  String v;
  if (j[i] == '"') {
    i++;
    while (i < n && j[i] != '"') {
      if (j[i] == '\\' && i + 1 < n) i++;
      v += j[i++];
    }
  } else {
    while (i < n && j[i] != ',' && j[i] != '}' && j[i] != ' ') v += j[i++];
  }
  return v;
}