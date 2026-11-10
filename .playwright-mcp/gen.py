import sys
tpl=open('create-cc.tpl.js',encoding='utf-8').read()
open('run-cc.js','w',encoding='utf-8').write(tpl.replace('__CFG__',sys.argv[1]))
