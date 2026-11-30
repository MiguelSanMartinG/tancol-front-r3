"""
Convierte el Catálogo Nacional de Códigos Postales de Correos de México (SEPOMEX)
a JSON (un archivo por los 2 primeros dígitos). Referencia para el backend (Buzón 14): muestra cómo
leer el TXT (latin-1, separado por «|», 2 renglones de encabezado) y agrupar colonias por CP.

Uso:
  1. Descarga el TXT de https://www.correosdemexico.gob.mx/SSLServicios/ConsultaCP/CodigoPostal_Exportar.aspx
     (estado «Todos», formato TXT) y descomprímelo.
  2. python3 convertir-codigos-postales.py CPdescarga.txt carpeta-salida

Formato de cada CP: [estado, municipio, ciudad, [[colonia, tipo], ...]]
Catálogo usado: versión del 21-11-2026.
"""
import sys, json, os, collections
src, out = sys.argv[1], sys.argv[2]
datos = collections.OrderedDict()
with open(src, encoding='latin-1') as f:
    lines = f.read().splitlines()
hdr = lines[1].split('|')
ix = {k: i for i, k in enumerate(hdr)}
for line in lines[2:]:
    c = line.split('|')
    if len(c) < 6: continue
    cp = c[ix['d_codigo']].strip()
    if len(cp) != 5 or not cp.isdigit(): continue
    e = datos.setdefault(cp, [c[ix['d_estado']].strip(), c[ix['D_mnpio']].strip(), c[ix['d_ciudad']].strip(), []])
    a = [c[ix['d_asenta']].strip(), c[ix['d_tipo_asenta']].strip()]
    if a not in e[3]: e[3].append(a)
por = collections.defaultdict(dict)
for cp, v in datos.items(): por[cp[:2]][cp] = v
total = 0
for p, d in por.items():
    s = json.dumps(d, ensure_ascii=False, separators=(',', ':'))
    open(os.path.join(out, p + '.json'), 'w', encoding='utf-8').write(s)
    total += len(s.encode())
print('cps', len(datos), 'archivos', len(por), 'total_kb', total // 1024, 'max_kb', max(len(json.dumps(d, ensure_ascii=False, separators=(",", ":")).encode()) for d in por.values()) // 1024)
