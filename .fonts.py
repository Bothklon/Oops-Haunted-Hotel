import re,urllib.request
css=open('remote.css',encoding='utf-8').read()
out=[]
for sub,block in re.findall(r'/\* ([\w-]+) \*/\s*(@font-face \{.*?\})',css,re.S):
    if sub not in ('thai','latin'): continue
    fam=re.search(r"font-family: '([^']+)'",block).group(1); w=re.search(r'font-weight: (\d+)',block).group(1)
    url=re.search(r'url\((https://fonts\.gstatic\.com/[^)]+\.woff2)\)',block).group(1)
    name=f"{fam.replace(' ','')}-{w}-{sub}.woff2"
    open(name,'wb').write(urllib.request.urlopen(url).read())
    out.append(block.replace(url,name))
open('fonts.css','w',encoding='utf-8').write('\n'.join(out)+'\n')
