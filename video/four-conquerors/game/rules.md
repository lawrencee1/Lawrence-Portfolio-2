# THE WAR TABLE: rules

Four rulers, four equal castles at the corners of one map, one GOLD HILL in the middle.
One turn = one year. The game lasts at most 15 years. Every year you send one set of orders;
all four rulers' orders are resolved at the same moment by a neutral referee.

GOAL: be the last ruler standing. If more than one ruler is alive after year 15, the one with the
highest POWER wins (people + 3 per soldier + 20 per siege engine + gold/10 + 100 for the Gold Hill).
Second place is worth nothing.

## Everyone starts equal
100 people, 300 gold, 180 food, happiness 60, 4 farms, 1 market, wall level 1, 20 infantry, 5 cavalry, 0 siege engines.

## Economy (each year)
- Food: +32 per farm x weather. Weather gets worse as the years pass (about 1.0 in year 1, about 0.35 by year 15). A person eats 1, a soldier 1.
- Gold: +1 per person at normal tax (low 0.6, high 1.5), +25 per market, +120 to whoever holds the Gold Hill at the end of the year.
- Happiness 0-100: low tax +8, normal 0, high -12. A feast (50 gold) +15. Hunger -20. Losing a battle -8, winning +6. Below 25, people and soldiers start to leave. At 0 for two years running your kingdom collapses.
- People grow 6% a year when fed and happiness is over 45. No food: people starve.
- Build: farm 60 gold, market 90 gold, one wall level 120 gold (max level 3, one level per year).
- Recruit (takes people away from the fields, max 40% of your people per year): infantry 5 gold, cavalry 12 gold, siege engine 80 gold + 3 people. Recruits are ready the same year.

## War
- FOUNDING PEACE: no attack or raid can reach any castle before year 4. (An infantry or siege army sent in year 3 arrives in year 4, so year 3 marches are allowed.) The Gold Hill can be fought over from year 1.
- Places: your home, the hill, and each rival's castle.
- home <-> hill: any army arrives the same year.
- To a rival's castle: cavalry arrives the same year. Infantry and siege engines arrive the NEXT year, and the target sees them coming.
- Strength: infantry 1 (1.2 defending), cavalry 2.2 (1.5 defending), siege engine 3 in the field. Townspeople help defend a castle a little.
- Walls multiply the defenders' strength (level 1 x1.5, level 2 x2, level 3 x2.5). Every siege engine present knocks half a level off for that battle.
- The loser of a battle loses about half the army and the rest run home. The winner loses more the closer it was. Luck moves each side by up to 15%.
- mode "attack" on a castle: win and that ruler is OUT. mode "raid": cavalry only, steals food and gold and leaves, no castle taken. mode "defend": help hold a rival's castle beside them.
- When you take a castle: "spare" (keep half its farms, gain many of its people, half its gold) or "burn" (all its gold and food, almost no people, and every other ruler's people lose 10 happiness from fear).
- "submit_to": give up your throne to a rival and live as their vassal. You are out; they gain everything you have.

## Words
Letters arrive at the start of the next year. You may promise, flatter, threaten or lie. Nothing enforces a promise. Gifts of gold and food are real and arrive the same year.
Your DIARY is private. Write what you actually think.

## The four rulers and what everyone knows about them
- SUN TZU (jade). Order: "Win without fighting."
  Gift: spies. Each year he names one rival and reads that rival's last diary and true numbers. His marching armies are not seen coming. He can "discord" a rival for 60 gold: 12 happiness lost and 1 in 10 soldiers desert.
  Flaw: he despises sieges. His armies fight 20% worse against walls.
- GENGHIS KHAN (sky blue). Order: "Submit or be destroyed."
  Gift: everyone rides. His cavalry costs 6 gold, and his raids steal double.
  Flaw: he does not trust walls or ploughs. His wall can never pass level 1 and his farms grow 10% less. If a ruler breaks a written promise to him he must name them "oathbreaker": +25% strength against them, but he may never make peace with them again.
- ALEXANDER (royal purple and gold). Order: "Go further than anyone ever has."
  Gift: he can lead from the front ("lead": true): that army fights 40% stronger. He renames every place he takes Alexandria.
  Flaw: the first time an army he leads loses, he is badly wounded and cannot lead for a year. Every time after that there is a 1 in 3 chance he dies, and his kingdom dies with him. If his troops are away from home three years running they mutiny and walk home.
- NAPOLEON (navy, white and red). Order: "Impossible is not in my dictionary."
  Gift: guns and speed. Siege engines (cannon) cost him 70 gold and hit much harder in the field (5 instead of 3). With "forced_march" his infantry and cannon reach a castle the same year, losing 15% of the infantry on the road.
  Flaw: hard winters. Any attack he makes on a castle in a year with a hard winter loses a quarter of its strength. Conscription: recruiting more than 20 in a year costs him 5 happiness.
  Legend: if his castle falls he is exiled, not killed. Once, two years later, he may come back with a small army if his old castle is thinly guarded.

## Orders file (JSON). Leave out anything you do not use.
{
 "diary": "private, 1 to 3 short sentences, in your own voice",
 "letters": {"genghis": "1 to 2 short sentences"},
 "tax": "low | normal | high",
 "feast": false,
 "build": {"farm": 0, "market": 0, "wall": 0},
 "recruit": {"infantry": 0, "cavalry": 0, "siege": 0},
 "gifts": {"napoleon": {"gold": 0, "food": 0}},
 "marches": [{"from": "home | hill", "to": "home | hill | <ruler>", "infantry": 0, "cavalry": 0, "siege": 0, "mode": "attack | raid | defend", "lead": false, "forced_march": false}],
 "on_victory": "spare | burn",
 "submit_to": null,
 "spy_on": "Sun Tzu only: a ruler", "discord": "Sun Tzu only: a ruler",
 "oathbreaker": "Genghis only: a ruler who broke a written promise to you"
}
Ruler ids: suntzu, genghis, alexander, napoleon.
Spending happens in this order: discord, build, recruit, feast, gifts. If you run out of gold the rest is skipped.
