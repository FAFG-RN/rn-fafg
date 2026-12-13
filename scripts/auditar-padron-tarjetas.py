"""Auditoría de acreditaciones FAFG. Solo lectura: no imprime DNI/nombres ni escribe producción."""
import argparse,json,re,unicodedata,warnings
from collections import defaultdict,Counter
from pathlib import Path
import openpyxl
warnings.filterwarnings("ignore",category=UserWarning,module="openpyxl")

def original_name(value):
    if not isinstance(value,str): return ''
    t=unicodedata.normalize('NFKD',value.upper())
    return ' '.join(re.sub('[^A-Z ]',' ',''.join(c for c in t if not unicodedata.combining(c))).split())
def key(v): return ' '.join(sorted(original_name(v).split()))
def dni(v):
    if type(v) in (int,float):
        if v<0 or int(v)!=v: return None
        v=str(int(v))
    if not isinstance(v,str) or not re.fullmatch(r'[0-9]+(?:[. ]+[0-9]+)*',v.strip()):return None
    v=re.sub(r'[. ]','',v.strip())
    return v if re.fullmatch('[0-9]{7,8}',v) and len(set(v))>1 else None
def indices(row):
    return {original_name(v):i for i,v in enumerate(row) if isinstance(v,str)}
def resolve(nk, declared, local_by_name, accepted_ids):
    local=local_by_name.get(nk,set())
    if len(local)>1 or declared and local and declared not in local:
        return None,'identidad_en_conflicto'
    if declared:
        return (declared,'dni_en_acreditacion') if declared in accepted_ids else (None,'dni_sin_referencia')
    if len(local)==1:
        d=next(iter(local))
        return (d,'nombre_unico_en_datos_local') if d in accepted_ids else (None,'dni_sin_referencia')
    return None,'sin_dni_verificado'
def check_books(paths, selected_names):
    books=[]
    cross=defaultdict(set)
    examples=defaultdict(set)
    for fn in paths:
        w=openpyxl.load_workbook(fn,read_only=True,data_only=True)
        roster=defaultdict(set); tab=next((s for s in w.sheetnames if original_name(s)=='DATOS'),None)
        if tab:
            it=w[tab].iter_rows(min_row=1,max_row=min(w[tab].max_row or 20000,20000),max_col=25,values_only=True)
            hdr=None
            for i,row in enumerate(it,1):
                if hdr is None:
                    if i>15:break
                    ix=indices(row)
                    if 'DNI' in ix and 'JUGADOR' in ix: hdr=(ix['DNI'],ix['JUGADOR'])
                    continue
                d,n=dni(row[hdr[0]]),key(row[hdr[1]])
                if d and n:
                    roster[n].add(d);cross[n].add(d)
                    if n in selected_names:examples[n].add(d)
        books.append((fn,w,roster))
    ambiguous={n for n,ds in cross.items() if len(ds)>1}
    ids={d for ds in cross.values() for d in ds}
    report={'archivos_analizados':len(books),'documentos_distintos_detectados':len(ids),
            'nombres_normalizados_con_distintos_dni':len(ambiguous),'fuentes':[]}
    for fn,w,roster in books:
        o={'archivo':fn.name,'dni_en_datos':len({d for ds in roster.values() for d in ds}),'hojas_con_tarjetas':[], 'auditoria':{},'pruebas':{}}
        counts=Counter()
        for tab in w.sheetnames:
            if not re.fullmatch(r'AC[0-9]+',tab,re.I):continue
            it=w[tab].iter_rows(min_row=1,max_row=min(w[tab].max_row or 1200,1200),max_col=32,values_only=True)
            head=list(row for _,row in zip(range(4),it))
            if len(head)<4:continue
            si=indices(head[3]); holes={int(m[1]):i for i,v in enumerate(head[2]) if (m:=re.fullmatch(r'H(1[0-8]|[1-9])',str(v or '').strip(),re.I))}
            if 'JUGADOR' not in si or len(holes)!=18:continue
            found=False
            for row in it:
                n=key(row[si['JUGADOR']])
                if not n or n in {'JUGADOR','PAR'}:continue
                strokes=[row[holes[i]] for i in range(1,19)]
                played=[v for v in strokes if type(v) is int and v>0]
                if not played:continue
                found=True
                direct=dni(row[si.get('DNI',3)])
                d,reason=resolve(n,direct,roster,ids)
                if reason=='nombre_unico_en_datos_local' and n in ambiguous: d,reason=None,'homonimo_entre_fuentes'
                counts[reason]+=1
                if d and any(d in examples.get(k,set()) and len(examples[k])==1 for k in selected_names):
                    for k in selected_names:
                        if len(examples.get(k,set()))==1 and d in examples[k]:
                            o['pruebas'].setdefault(selected_names[k],[]).append([tab,'18 hoyos' if len(played)==18 else 'incompleta'])
            if found:o['hojas_con_tarjetas'].append(tab)
        o['auditoria']=dict(counts);report['fuentes'].append(o);w.close()
    return report
def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('folder',type=Path)
    p.add_argument('--prueba',action='append',default=[],help='Nombre de un caso autorizado; imprime solo etiquetas numeradas')
    a=p.parse_args(); paths=sorted(x for x in a.folder.iterdir() if x.suffix.lower() in ('.xlsx','.xlsm') and not x.name.startswith('~$'))
    if not paths: p.error('No hay archivos Excel elegibles')
    print(json.dumps(check_books(paths,{key(v):str(i) for i,v in enumerate(a.prueba,1)}),ensure_ascii=False,indent=2))
if __name__=='__main__':main()
