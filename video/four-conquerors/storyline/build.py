import html,re
e=html.escape
# scene: id, year, title, narration, lines[(who,kind,text)], staging note, alt
S=[
('01','Opening','Four kings, one hill',
"Four of history's greatest conquerors. One map. One hill full of gold. Every one of them is an AI, with the same castle, the same hundred people and the same twenty-five soldiers. The only difference is one order: the idea each of them lived by. Nobody wrote their moves. Nobody picked the winner. We let them play until one was left.",
[], "Slow push in. Faces switch on one by one.",
"The four robot kings standing in a meadow in front of a brown mountain with gold veins"),
('02','The rulers','Sun Tzu: win without fighting',
"In the north east, Sun Tzu. His order: win without fighting. His gift is spies. Every year he picks one rival and reads that rival's private diary. His weakness is castles. He hates attacking walls, and his army fights worse against them.",
[('suntzu','Diary, year 1',"Four castles and one shiny hill, like four crows and a single crust. I will plant beans and read other people's diaries while they bleed for it.")],
"Paper cranes fly in through the bamboo and land on his sleeve.",
"Sun Tzu as a jade green robot with a white beard in front of a pagoda fortress, with paper crane spies"),
('03','The rulers','Genghis Khan: submit or be destroyed',
"In the north west, Genghis Khan. His order: submit or be destroyed. He makes everyone the same offer, once, and politely. In his camp everybody rides, and his horsemen cost him half of what the others pay. But he does not trust walls, and he will never build a second one. Remember that.",
[('genghis','Letter to Sun Tzu, year 1',"Scholar, submit and keep your head, your books and a good horse. I ask this once, politely.")],
"Sunset on the steppe. Horses run through the frame.",
"Genghis Khan as a sky blue robot with a fur hat in front of his tent camp at sunset"),
('04','The rulers','Alexander the Great: go further than anyone ever has',
"In the south west, Alexander. His order: go further than anyone ever has. He leads from the front on his horse, Bucephalus, and when he does, his army fights far harder. Everything he takes, he renames Alexandria. But the first time he loses up there, he is wounded. After that, every battle he leads and loses could kill him.",
[('alexander','Diary, year 1',"The Gold Hill sits empty and three great men are still counting their sacks. Bucephalus was pawing the ground before I had finished my breakfast, and he is always right.")],
"Bucephalus paws the ground on the word breakfast.",
"Alexander as a purple and gold robot beside his black horse in front of a white temple citadel"),
('05','The rulers','Napoleon: impossible is not in my dictionary',
"And in the south east, Napoleon. His order: impossible is not in my dictionary. He has cannon, he marches all night, and he counts everything, bread most of all. He writes his diary to his wife, Josephine. His weakness is the one you are already thinking of. Winter.",
[('napoleon','Letter to Alexander, year 1',"I have read every campaign of yours and corrected them in the margins. Stay off my hill and we may discuss who is second in history.")],
"A cannon fires behind him. He does not blink.",
"Napoleon as a navy and white robot with a wide hat beside a cannon and a crate of bread, in front of a star fort"),
('06','The rules','The war table',
"Four castles in four corners. In the middle, the Gold Hill, which pays 120 gold a year to whoever is standing on it. No castle can be attacked before year four. As the years go by, the harvests get worse. In letters, you may lie. In your diary, you tell the truth. And diaries are private, unless your neighbour is Sun Tzu.",
[], "Overhead map. This is the shot the video keeps coming back to between years.",
"A wooden table with a model map: four castles at the corners and the Gold Hill in the centre"),
('07','Year 1','Three of them run for the gold',
"Year one. Three of the four go straight for the hill. Genghis gets there first. Then Alexander charges up the slope, in front of his own men, and throws him off, 75 to 71. He has barely sat down when Napoleon's cannon arrive. 48 to 47. Alexander is carried home wounded. The fourth king did not come. Sun Tzu planted beans.",
[('napoleon','Diary, year 2',"Alexander came to my hill, led from the front, and went home on a stretcher; I admired him and fired anyway.")],
"The two battle scores appear as big numbers over the charge.",
"Alexander on horseback charging Genghis Khan's riders on the green slope"),
('08','Years 2 and 3','A drain with a flag on it',
"Year two. Genghis takes the hill from Napoleon. Alexander takes it from Genghis before the horses are watered. Year three. Genghis takes it back, and this time he holds it. The hill has now been taken six times in three years, and it has cost all three of them soldiers. Sun Tzu still has not moved.",
[('suntzu','Diary, year 3',"A hill that changes owners every year is not a treasure, it is a drain with a flag on it. They pour in men, and I count the splashes."),
 ('suntzu','Same diary',"Napoleon now writes his diary to his wife, which I find very useful and slightly embarrassing.")],
"Flags swap on the hilltop in fast cuts.",
"Genghis Khan on top of the Gold Hill with broken purple and tricolour flags around him"),
('09','Year 4','Everybody leaves home on the same night',
"Year four. The peace is over, and castles can fall. Genghis takes 34 riders off the hill and sends them at Napoleon's castle. He leaves five men at home. Napoleon has had the same idea, in the other direction. He marches his cannon through the night toward the Khan's camp. Two armies, passing in the dark, each heading for the other one's empty house.",
[('genghis','Letter to Napoleon',"You advised a long holiday. I am taking it at your house."),
 ('napoleon','Diary',"The Khan sits on my hill with all his horses, which means nobody is sitting in his house.")],
"Night and fog. Wheels on one side, hooves on the other.",
"Napoleon's cannon and Genghis Khan's riders passing each other at night"),
('10','Year 4','The Khan falls, and Alexander is late',
"Napoleon gets there first. Two cannon and 17 men against five guards. 30 to 11. The man who told everyone to kneel is out of the game. Then Alexander arrives, in full purple, to conquer a camp that already belongs to somebody else. And 45 of Sun Tzu's men are still walking toward it.",
[('alexander','Diary, year 5',"I have never been second to a door before and I did not sleep."),
 ('genghis','Last words',"A man with no walls must never leave his tent empty, and I did.")],
"Hold on Alexander's face. Let the silence do the joke.",
"Alexander arriving at the tent camp, which already flies Napoleon's flags"),
('11','Years 5 and 6','Sixty men and a pot of tea',
"Year five is a hard winter. Alexander takes the empty hill again and beats off Napoleon, then Sun Tzu. But his riders have slept on stone for too long. In year six he brings them home before they mutiny. The hill is empty for one season. Sun Tzu walks 60 men up it, and nobody is there to stop him.",
[('suntzu','Letter to Alexander, year 6',"You asked what the army is for. It is very good at sitting on hills.")],
"The first calm shot of the war. Steam from the teapot.",
"Sun Tzu standing on the Gold Hill with his jade soldiers and a small tea table"),
('12','Years 7 and 8','The man who reads diaries',
"Now Sun Tzu does the hardest thing in war, which is nothing. He builds his wall as high as it can go. He reads Alexander's diary. He slips forged orders into both of his rivals' camps, and their soldiers begin to desert. But he has a problem of his own. By year eight he has more than a hundred soldiers and only fifteen people left to feed them. His rivals can count too. They both decide to wait until he starves.",
[('napoleon','Diary, year 8',"Forged orders in my own handwriting, and badly spelled: that is Sun Tzu, and I am offended twice. Josephine, if a letter says I stopped loving you, he wrote it."),
 ('alexander','Diary, year 8',"I am sitting in my tent like Achilles, which I always said was his worst idea.")],
"Candlelight. He moves the little figures of his rivals across the desk.",
"Sun Tzu at a desk by candlelight with a letter and small figures of his three rivals"),
('13','Year 9','Alexander cannot wait',
"Year nine. Another hard winter. In Alexander's diary, Sun Tzu reads that the great man is brushing his horse and explaining the war to it. So he sends him one more rumour to chew on. And Alexander cracks. He rides around the hill and straight at Sun Tzu's wall. At noon. In front. With 34 riders.",
[('suntzu','Diary',"A man who waits against his own nature is rotting from the inside, so I will send him a little more rumour to chew."),
 ('alexander','Diary',"I go at noon, in front, with the purple up, so that no one can say afterwards it was luck or darkness. I have not slept and have never felt better.")],
"The fastest shot in the film. Music up, then cut it dead.",
"Alexander leading a cavalry charge through snow at Sun Tzu's gate"),
('14','Year 9','Bucephalus walks home alone',
"112 against 140. The wall holds. He had already been wounded once, so this time there was a one in three chance that he would not get up. He did not get up. His kingdom ends with him.",
[('suntzu','Diary, year 10',"He came at noon, in front, in purple, exactly as he promised himself, and a wall does not care about colour."),
 ('alexander','Last words',"I ran out of life before I ran out of world.")],
"No music. Only wind and hooves.",
"A black horse standing alone in the snow beside a helmet and a sword"),
('15','Years 10 to 12','Two left',
"Two kings left. In year ten Napoleon drags four cannon to Sun Tzu's wall. 61 to 78. He goes home and calls it a tactical stroll. In year eleven nobody attacks anybody. Then comes year twelve, the third hard winter. Everyone knows Napoleon hates attacking in winter. So that is exactly when he attacks. 27 to 59.",
[('napoleon','Diary, year 12',"Everyone knows I hate marching on a castle in winter, which is exactly why I march tonight. Josephine, if my toes fall off, love the rest of me.")],
"Snow, drums, and a very small army behind a very proud man.",
"Napoleon marching through deep snow with his soldiers and a cannon"),
('16','Year 13','The view from the top',
"But look at the hill. While Napoleon was marching on that wall, Sun Tzu sent 80 men down from the hill, the other way. Year thirteen. Napoleon takes everyone he has left up the slope, beats the last six guards, and finally wins back the Gold Hill. He takes out his spyglass to enjoy the view. And there, at his own front door, stand 80 jade soldiers. There is nobody home.",
[('suntzu','Letter to Napoleon',"My house was a little crowded for you, so I have sent some of my guests to yours. Open the door, it is cold, and you will be treated kindly.")],
"Spyglass view, slow focus, then his face.",
"Napoleon on the Gold Hill looking through a spyglass at jade soldiers in front of his castle"),
('17','The winner','Sun Tzu is the last one standing',
"Sun Tzu wins. Napoleon started seven battles. Alexander led from the front until it killed him. Genghis asked everyone to kneel, and left his door open. Sun Tzu started two battles in thirteen years, and he won the one that mattered. He has a hundred soldiers, nobody left to fight, and five people left in his whole kingdom.",
[('suntzu','Last words',"I did not win without fighting, I am sorry to say, but I did wait until the fighting was only a formality."),
 ('napoleon','Last words',"He read my post and I counted his bread, and I regret to report that reading beat counting, though I call the whole affair a short holiday.")],
"He pours four cups. Three hats sit on three empty stools.",
"Sun Tzu at a tea table with the hats of his three rivals on empty stools"),
]
K={'suntzu':'Sun Tzu','genghis':'Genghis Khan','alexander':'Alexander','napoleon':'Napoleon'}
def secs(s):
    n=len(s[3].split());q=sum(len(l[2].split()) for l in s[4]);return round((n/2.55+q/2.4+2.5+1.0*len(s[4]))/1)
t=0;out=[];words=0;chars=0
def mm(x):return f'{x//60}:{x%60:02d}'
for s in S:
    d=secs(s);words+=len(s[3].split())+sum(len(l[2].split()) for l in s[4]);chars+=len(s[3])+sum(len(l[2]) for l in s[4])
    q=''.join(f'<blockquote class="{w}"><b>{K[w]}</b> <span>{e(k)}</span><p>{e(x)}</p></blockquote>' for w,k,x in s[4])
    out.append(f'''<article id="scene-{int(s[0])}"><img src="img/s{s[0]}.jpg" width="1600" height="900" alt="{e(s[6])}"{' loading="lazy"' if int(s[0])>3 else ''}>
<div class="txt"><div class="head"><p class="when">Scene {int(s[0])}, {e(s[1][0].lower()+s[1][1:])} <span>{mm(t)} to {mm(t+d)}</span></p><h3>{e(s[2])}</h3><p class="shot">{e(s[5])}</p></div>
<div class="say"><p>{e(s[3])}</p>{q}</div></div></article>''');t+=d
print('runtime',mm(t),'words',words,'chars',chars)
hill=[('napoleon',1),('alexander',1),('genghis',1),(None,1),('alexander',1),('suntzu',7),(None,1)]
lives=[('genghis',4,'Falls in year 4 to Napoleon'),('alexander',9,"Dies in year 9 at Sun Tzu's wall"),('napoleon',13,'Falls in year 13 to Sun Tzu'),('suntzu',13,'Last one standing')]
y=''.join(f'<i>{n}</i>' for n in range(1,14))
hb=''.join(f'<i class="{k or "none"}" style="grid-column:span {n}">{(K[k].split()[0] if k!="suntzu" else "Sun Tzu") if k and n>1 else ""}</i>' for k,n in hill)
lb=''.join(f'<div class="row"><b>{K[k]}</b><div class="tr"><i class="{k}" style="width:{n/13*100:.2f}%"></i></div><span>{t2}</span></div>' for k,n,t2 in lives)
tpl=open('tpl.html').read()
tpl=tpl.replace('{{SCENES}}','\n'.join(out)).replace('{{YEARS}}',y).replace('{{HILL}}',hb).replace('{{LIVES}}',lb).replace('{{RUN}}',f'{t//60} minutes {t%60} seconds')
open('index.html','w').write(tpl)
