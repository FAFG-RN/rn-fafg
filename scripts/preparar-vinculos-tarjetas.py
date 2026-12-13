"""Consolidar candidatos por DNI y evento para una previsualización privada, sin escribir en la app."""
import argparse,collections,json,re,stat
from pathlib import Path
import openpyxl
import runpy
_support=runpy.run_path(str(Path(__file__).with_name('auditar-padron-tarjetas.py')))
dni,key,original_name,resolve=(_support[k] for k in ('dni','key','original_name','resolve'))

def indices(row):
    header={}
    for i,value in enumerate(row):
        if isinstance(value,str):
            header.setdefault(original_name(value),i)
    return header

def positive(v):
    return v if type(v) is int and v>0 else None

def scan(folder,manifest):
    canonical=collections.defaultdict(list); problems=collections.Counter(); sources={}
    for spec in manifest:
        p=folder/spec['file']
        if not p.is_file(): problems['archivo_no_disponible']+=1; continue
        with_book=openpyxl.load_workbook(p,read_only=True,data_only=True,keep_links=False)
        try:
            idx=collections.defaultdict(set)
            books=with_book
            if 'DATOS' not in books:problems['sin_padron']+=1;continue
            rows=books['DATOS'].iter_rows(max_row=12000,max_col=12,values_only=True)
            h=indices(next(rows,()))
            if not {'DNI','JUGADOR'}<=h.keys():problems['sin_encabezado_padron']+=1;continue
            for x in rows:
                d,n=dni(x[h['DNI']]),key(x[h['JUGADOR']])
                if d and n:idx[n].add(d)
            ids=set().union(*idx.values()) if idx else set()
            for nround in spec['rounds']:
                sn=f'AC{nround}'
                if sn not in books:problems['hoja_no_disponible']+=1;continue
                rt=books[sn].iter_rows(max_row=min(books[sn].max_row or 1200,1200),max_col=32,values_only=True)
                head=[next(rt,()) for _ in range(4)]
                ix=indices(head[3])
                holes={int(m[1]):i for i,v in enumerate(head[2]) if (m:=re.fullmatch(r'H(1[0-8]|[1-9])',str(v or '').strip(),re.I))}
                if not {'JUGADOR','SCORE'}<=ix.keys() or len(holes)!=18:problems['formato_no_soportado']+=1;continue
                event=(spec['season'],spec['competition'],spec.get('zone',''),nround)
                found=0
                for ri,row in enumerate(rt,5):
                    name=key(row[ix['JUGADOR']])
                    if not name:continue
                    raw=row[ix['SCORE']]
                    scores=tuple(positive(row[holes[i]]) for i in range(1,19))
                    status=raw.strip().upper() if isinstance(raw,str) else None
                    score=positive(raw)
                    if score is None and not any(scores) and status not in {'NPT','DSC','DQ'}:continue
                    if 'DNI' not in ix:
                        # El Excel oficial de Copa conserva DNI en la col. D de AC2,
                        # aunque el encabezado está vacío: autorizar explícitamente por fuente.
                        col=spec.get('confirmed_dni_col',{}).get(sn)
                        value=row[col-1] if col and 1<=col<=len(row) else None
                    else:value=row[ix['DNI']]
                    found+=1
                    d,why=resolve(name,dni(value),idx,ids)
                    if d is None:problems[why]+=1;continue
                    if why!='dni_en_acreditacion':
                        problems['sin_dni_directo_en_la_tarjeta']+=1;continue
                    payload=(score,scores,status,positive(row[ix['TOTAL']]) if 'TOTAL' in ix else None)
                    canonical[(d,*event)].append((payload,(p.name,sn,ri),name))
                if found:sources['/'.join(map(str,event))]=found
        finally:with_book.close()
    authoritative={}; duplicate=0
    for k,rows in canonical.items():
        if len({r[0] for r in rows})>1:
            problems['resultados_distintos_misma_identidad_y_ronda']+=1
            continue
        duplicate+=len(rows)-1
        authoritative[k]=rows[0]
    return authoritative,problems,sources,duplicate

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("dir",type=Path)
    p.add_argument("manifest",type=Path)
    p.add_argument("--prueba",action="append",default=[],help="Caso autorizado. Solo imprime la etiqueta numérica.")
    a=p.parse_args()
    rows,errors,sources,dupes=scan(a.dir,json.loads(a.manifest.read_text()))
    state=collections.Counter()
    for payload,_,_ in rows.values():
        score,holes,flag,net_score=payload
        if flag in {'NPT','DSC','DQ'}: state[flag]+=1
        elif sum(v is not None for v in holes)==18 and score and sum(holes)!=score:state['18_hoyos_discrepancia_bruto']+=1
        elif sum(v is not None for v in holes)==18:state['18_hoyos']+=1
        elif any(holes):state['hoyos_parciales']+=1
        elif score:state['solo_total']+=1
    results={}
    for i,n in enumerate(a.prueba,1):
        ids={k[0] for k,v in rows.items() if v[2]==key(n)}
        results[str(i)]={"coincidencia_unica":len(ids)==1}
        if len(ids)==1:
            d=next(iter(ids));results[str(i)]['por_competencia']=dict(collections.Counter(k[2] for k in rows if k[0]==d))
    print(json.dumps(dict(candidatos=len(rows),estados=dict(state),conflictos=dict(errors),copias_no_duplicadas=dupes,fuentes=sources,pruebas=results),ensure_ascii=False,indent=2))
if __name__=='__main__':main()
