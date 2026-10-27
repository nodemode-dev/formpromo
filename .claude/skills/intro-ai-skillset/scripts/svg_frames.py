"""SVG reader for the morph pipeline. Standard library only.

Parses path data into cubic segments, resolves element transforms into
coordinates, and resolves paint fully. The gradient resolver walks the whole
reference chain and takes the first defined value for every attribute, including
the gradient transform, because reading only the stops through a link and the
transform from the referring element silently rotates gradients on exactly the
elements that use the link. That defect looks like a deliberate recolour and is
the reason this file exists as its own module.

Used by vector_morph.py. Also usable directly:

    import svg_frames
    elements = svg_frames.parse_frame("frame-001.svg")
"""
import re, math
import xml.etree.ElementTree as ET

SVG='{http://www.w3.org/2000/svg}'
XLINK='{http://www.w3.org/1999/xlink}'

def parse_transform(s):
    # returns 3x3 matrix as tuple (a,b,c,d,e,f) for [[a,c,e],[b,d,f]]
    m = (1,0,0,1,0,0)
    if not s: return m
    def mul(m1,m2):
        a1,b1,c1,d1,e1,f1=m1; a2,b2,c2,d2,e2,f2=m2
        return (a1*a2+c1*b2, b1*a2+d1*b2, a1*c2+c1*d2, b1*c2+d1*d2, a1*e2+c1*f2+e1, b1*e2+d1*f2+f1)
    for name,args in re.findall(r'(\w+)\s*\(([^)]*)\)', s):
        v=[float(x) for x in re.split(r'[\s,]+',args.strip()) if x]
        if name=='translate': t=(1,0,0,1,v[0],v[1] if len(v)>1 else 0)
        elif name=='rotate':
            a=math.radians(v[0]); ca,sa=math.cos(a),math.sin(a)
            t=(ca,sa,-sa,ca,0,0)
            if len(v)==3:
                cx,cy=v[1],v[2]
                t=mul(mul((1,0,0,1,cx,cy),t),(1,0,0,1,-cx,-cy))
        elif name=='scale': t=(v[0],0,0,v[1] if len(v)>1 else v[0],0,0)
        elif name=='matrix': t=tuple(v)
        else: t=(1,0,0,1,0,0)
        m=mul(m,t)
    return m

def apply_m(m,x,y):
    a,b,c,d,e,f=m
    return (a*x+c*y+e, b*x+d*y+f)

def parse_path(d):
    """Return list of subpaths; each subpath = list of cubic segments [(p0,p1,p2,p3)], closed flag."""
    tokens = re.findall(r'[MmLlHhVvCcSsQqTtAaZz]|-?\d*\.?\d+(?:e[-+]?\d+)?', d)
    i=0; cur=(0,0); start=(0,0); prev_c2=None; prev_cmd=None
    subs=[]; segs=[]
    def num():
        nonlocal i
        v=float(tokens[i]); i+=1; return v
    while i < len(tokens):
        t=tokens[i]
        if re.match(r'[A-Za-z]',t):
            cmd=t; i+=1
        else:
            cmd={'M':'L','m':'l'}.get(prev_cmd, prev_cmd)
        if cmd in 'Mm':
            if segs: subs.append((segs,False)); segs=[]
            x,y=num(),num()
            if cmd=='m': x+=cur[0]; y+=cur[1]
            cur=(x,y); start=cur
        elif cmd in 'Ll':
            x,y=num(),num()
            if cmd=='l': x+=cur[0]; y+=cur[1]
            p3=(x,y); segs.append(line_seg(cur,p3)); cur=p3
        elif cmd in 'Hh':
            x=num(); x=x+cur[0] if cmd=='h' else x
            p3=(x,cur[1]); segs.append(line_seg(cur,p3)); cur=p3
        elif cmd in 'Vv':
            y=num(); y=y+cur[1] if cmd=='v' else y
            p3=(cur[0],y); segs.append(line_seg(cur,p3)); cur=p3
        elif cmd in 'Cc':
            x1,y1,x2,y2,x,y=num(),num(),num(),num(),num(),num()
            if cmd=='c':
                x1+=cur[0]; y1+=cur[1]; x2+=cur[0]; y2+=cur[1]; x+=cur[0]; y+=cur[1]
            segs.append((cur,(x1,y1),(x2,y2),(x,y))); prev_c2=(x2,y2); cur=(x,y)
        elif cmd in 'Ss':
            x2,y2,x,y=num(),num(),num(),num()
            if cmd=='s': x2+=cur[0]; y2+=cur[1]; x+=cur[0]; y+=cur[1]
            if prev_cmd in 'CcSs' and prev_c2:
                x1,y1=2*cur[0]-prev_c2[0], 2*cur[1]-prev_c2[1]
            else: x1,y1=cur
            segs.append((cur,(x1,y1),(x2,y2),(x,y))); prev_c2=(x2,y2); cur=(x,y)
        elif cmd in 'Qq':
            qx,qy,x,y=num(),num(),num(),num()
            if cmd=='q': qx+=cur[0]; qy+=cur[1]; x+=cur[0]; y+=cur[1]
            c1=(cur[0]+2/3*(qx-cur[0]), cur[1]+2/3*(qy-cur[1]))
            c2=(x+2/3*(qx-x), y+2/3*(qy-y))
            segs.append((cur,c1,c2,(x,y))); cur=(x,y)
        elif cmd in 'Zz':
            if cur!=start:
                segs.append(line_seg(cur,start))
            cur=start
            subs.append((segs,True)); segs=[]
        else:
            raise ValueError('unsupported '+cmd)
        prev_cmd=cmd
    if segs: subs.append((segs,False))
    return subs

def line_seg(p0,p3):
    c1=(p0[0]+(p3[0]-p0[0])/3, p0[1]+(p3[1]-p0[1])/3)
    c2=(p0[0]+2*(p3[0]-p0[0])/3, p0[1]+2*(p3[1]-p0[1])/3)
    return (p0,c1,c2,p3)

def bez_pt(seg,t):
    p0,p1,p2,p3=seg; mt=1-t
    x=mt**3*p0[0]+3*mt*mt*t*p1[0]+3*mt*t*t*p2[0]+t**3*p3[0]
    y=mt**3*p0[1]+3*mt*mt*t*p1[1]+3*mt*t*t*p2[1]+t**3*p3[1]
    return (x,y)

def flatten(segs, per_seg=24):
    pts=[]
    for s in segs:
        for k in range(per_seg):
            pts.append(bez_pt(s,k/per_seg))
    pts.append(segs[-1][3])
    return pts

def poly_centroid_area(pts):
    a=0; cx=0; cy=0
    n=len(pts)
    for i in range(n):
        x0,y0=pts[i]; x1,y1=pts[(i+1)%n]
        cr=x0*y1-x1*y0
        a+=cr; cx+=(x0+x1)*cr; cy+=(y0+y1)*cr
    a*=0.5
    if abs(a)<1e-9:
        xs=[p[0] for p in pts]; ys=[p[1] for p in pts]
        return (sum(xs)/n,sum(ys)/n),0
    return (cx/(6*a), cy/(6*a)), a

def resolve_gradients(root):
    grads={}
    raw={}
    for g in root.iter(SVG+'linearGradient'):
        raw[g.get('id')]=g
    def chain(g):
        out=[]; node=g; hops=0
        while node is not None and hops<6:
            out.append(node)
            href=node.get(XLINK+'href') or node.get('href')
            node=raw.get(href[1:]) if href else None
            hops+=1
        return out
    for gid,g in raw.items():
        nodes=chain(g)
        def inh(attr):
            for n in nodes:
                v=n.get(attr)
                if v is not None: return v
            return None
        stops=[]
        for n in nodes:
            ss=[(float(s.get('offset') or 0), s.get('stop-color'), s.get('stop-opacity')) for s in n if s.tag==SVG+'stop']
            if ss: stops=ss; break
        m=parse_transform(inh('gradientTransform'))
        x1=float(inh('x1') or 0); y1=float(inh('y1') or 0)
        x2=float(inh('x2') or 1); y2=float(inh('y2') or 0)
        s=apply_m(m,x1,y1); e=apply_m(m,x2,y2)
        grads[gid]={'s':s,'e':e,'stops':stops}
    return grads

def parse_frame(path):
    tree=ET.parse(path); root=tree.getroot()
    grads=resolve_gradients(root)
    els=[]
    for p in root.iter(SVG+'path'):
        style=p.get('style') or ''
        sw=re.search(r'stroke-width:\s*([\d.]+)', style)
        sw=float(sw.group(1)) if sw else 1
        gm=re.search(r'stroke:\s*url\(#([^)]+)\)', style)
        gid=gm.group(1) if gm else None
        subs=parse_path(p.get('d'))
        assert len(subs)==1, f'{path}: multi-subpath'
        segs,closed=subs[0]
        pts=flatten(segs)
        (cx,cy),area=poly_centroid_area(pts)
        els.append({'segs':segs,'closed':closed,'sw':sw,'grad':grads.get(gid),
                    'centroid':(cx,cy),'area':area,'pts':pts,'gid':gid})
    return els
