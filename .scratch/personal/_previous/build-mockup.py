from pathlib import Path
import subprocess,base64,zipfile,json
root=Path(__file__).parent
h=Path('/Users/msv/Downloads/hhhh')
d=Path('/Users/msv/Desktop/stuff/prehog files')
assets={}
def add(k,data,mime='image/webp'):
    assets[k]='data:'+mime+';base64,'+base64.b64encode(data).decode()
for key,name in dict(tv=144795,swing=144809,climb=9491,books='Layer_group 2',car='Layer_group',desk='Untitled_Artwork 397',walk=d/'hogs_sprites/output_animations/main_actions/walk.png',city=d/'background 3/orig.png',rocket=6,school=8,lab=3,watch=2,**{'t'+str(i):n for i,n in enumerate([144802,144804,144805,144806,144807])}).items():
    if isinstance(name,int) and name<10:
        z=zipfile.ZipFile(h/f'Hoglitos {name}.zip'); data=z.read(z.namelist()[0])
    else:
        p=name if isinstance(name,Path) else h/((f'Group {name}' if isinstance(name,int) else name)+'.png'); data=p.read_bytes()
    add(key,subprocess.check_output(['magick','-','-resize','900x680>','-quality','88','webp:-'],input=data))
for f in ['grandstander','space-grotesk']:
    p=Path('/tmp/personal-check/node_modules/@fontsource-variable')/f/'files'/f'{f}-latin-wght-normal.woff2'
    if p.exists(): add(f,p.read_bytes(),'font/woff2')
routes=root.parent.parent/'src/routes/_authed'
for k,n in [('wall','Plaster_08-256x256'),('wood','Wood_13-256x256'),('dirt','Dirt_05-128x128'),('beam','pilar')]:
    add(k,(routes/('application' if k=='beam' else 'tour')/'-assets'/(n+'.png')).read_bytes(),'image/png')
t=(root/'mockup.template.html').read_text()
scene=(root/'platform.html').read_text()
css,js=scene.split('/* SCRIPT */')
t=t[:t.index('#view{')]+css+t[t.index('dialog{'):]
t=t[:t.index('.B #world:before')]+t[t.index('@container(max-width:500px){nav button'):]
t=t.replace('H*.78-y*s','H*.85-y*s').replace('H/770','H/820').replace('b.onclick=()=>load(v)','b.onclick=()=>{load(v);b.blur()}').replace("$('reset').onclick=resetPos", "$('reset').onclick=()=>{resetPos();$('reset').blur()}")
t=t[:t.index('const maps=')]+js+t[t.index('function hit('):]
t=t.replace('WASD / arrows · Tap to walk','← → Walk · ↑ ↓ Climb · Space Jump').replace("A:'Home',B:'Neighbourhood',C:'Studio'","A:'Gallery',B:'Loft',C:'Backstage'").replace('o.b+48','o.b').replace('if(k===\'e\'&&near',"if(e.code==='Space'&&e.target.tagName!=='BUTTON'){e.preventDefault();if(!e.repeat)jump()}if(k==='e'&&near").replace('new ResizeObserver(draw)','new ResizeObserver(draw)')
(root/'mockup.html').write_text(t.replace('ASSET_DATA',json.dumps(assets)))
