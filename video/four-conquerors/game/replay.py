"""Replays match.json through the engine and checks that every battle and the winner come out the same."""
import json,os;os.chdir(os.path.dirname(os.path.abspath(__file__)))
from engine import *
m=json.load(open('match.json'));g=Game(m['seed']);last={};w=None
for O in m['orders']:
    for i in g.alive():g.brief(i,last)
    last=O;w=g.resolve(O)
pick=lambda L:json.dumps([e for e in json.loads(json.dumps(L)) if e['type'] in('battle','fall','hill_taken')])
print('same battles:',pick(g.log)==pick(m['log']),'| winner:',w,'| years:',g.year)
