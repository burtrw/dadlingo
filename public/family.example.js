/* DadLingo family config. Copy this file to family.js (git-ignored) and make it yours.
   kids: one entry per kid; the key is their URL, so "sam" plays at /sam. Also list each kid in KIDS in wrangler.jsonc.
     topics: what they see. Set hidden:true to retire a topic they've mastered.
     themes: one per unit, in order. c and c2 are the theme colors; icon is a name from IC in index.html;
       win holds the cheers for a right answer; lines are word problems with {n} and {d} placeholders.
   family: more word-problem lines. About one problem in four uses one of these instead of the unit's theme.
   pet: the mascot pup's name. */
window.DADLINGO={
kids:{
  sam:{name:'Sam',topics:[{id:'fractions',hidden:false}],themes:[
    {name:'Soccer',c:'#2ea84a',c2:'#1f7c35',icon:'ball',win:['Goal!','Top corner!','What a strike!'],
     lines:['I scored on {n} of {d} penalty kicks.','Our team won {n} of {d} games this season.','{n} of my {d} passes found a teammate.']},
    {name:'Fishing',c:'#1a8fe0',c2:'#0f6cb0',icon:'fish',win:['Hooked it!','Nice catch!','Reeled it in!'],
     lines:['I landed {n} of my {d} casts today!','{n} of the {d} fish in the cooler are bass.','{n} of my {d} lures are bright green.']},
    {name:'Chess',c:'#6250d8',c2:'#4433a8',icon:'knight',win:['Checkmate!','Brilliant move!','Grandmaster!'],
     lines:['I won {n} of my {d} chess games.','I solved {n} of {d} chess puzzles.','{n} of my {d} games started with e4.']},
    {name:'Baking',c:'#d9488f',c2:'#a8306b',icon:'cupcake',win:['Delicious!','Fresh out of the oven!','Chef\'s kiss!'],
     lines:['{n} of the {d} cookies have chocolate chips.','{n} of the {d} cupcakes got sprinkles.','We used {n} of the {d} eggs in the carton.']},
    {name:'Airplanes',c:'#3d4fc9',c2:'#2a3896',icon:'plane',win:['Smooth landing!','Cleared for takeoff!','Wheels up!'],
     lines:['{n} of the {d} planes at the airport are jets.','{n} of the {d} seats on the flight are window seats.','{n} of the {d} flights today left on time.']}]},
  riley:{name:'Riley',topics:[{id:'fractions',hidden:false}],themes:[
    {name:'Percussion',c:'#d93d3d',c2:'#a82828',icon:'drum',win:['Rimshot!','Right on the beat!','Drum roll, please!'],
     lines:['I nailed {n} of the {d} rolls in my snare solo.','{n} of the {d} beats in this part are rests.','{n} of the {d} drummers in our section play snare.']},
    {name:'Football',c:'#d9661f',c2:'#a54a12',icon:'football',win:['Touchdown!','First down!','Field goal is good!'],
     lines:['Our QB completed {n} of {d} passes.','We converted {n} of {d} third downs.','{n} of the {d} plays were runs.']},
    {name:'Basketball',c:'#e8731c',c2:'#b5560e',icon:'hoop',win:['Swish!','Nothing but net!','And one!'],
     lines:['I made {n} of my {d} free throws.','{n} of the {d} shots in the game were threes.','We won {n} of {d} quarters.']},
    {name:'Space',c:'#3d4fc9',c2:'#2a3896',icon:'rocket',win:['Liftoff!','Out of this world!','Houston, we did it!'],
     lines:['{n} of the {d} rocket launches this year were at night.','{n} of the {d} planets I saw were bright.','{n} of the {d} astronauts on board are pilots.']},
    {name:'Pizza',c:'#cf9a06',c2:'#9b7303',icon:'pizza',win:['Delizioso!','Extra cheese!','Hot and fresh!'],
     lines:['We ate {n} of the {d} slices.','{n} of the {d} slices have pepperoni.','{n} of the {d} pizzas were delivered on time.']}]}
},
family:['Grandma read {n} of the {d} chapters in her book.','Grandpa planted {n} of the {d} seeds in the garden.',
  'The dog found {n} of the {d} tennis balls in the yard.','Our cousin colored {n} of the {d} pages in her coloring book.'],
/* The mascot's name, used where he's named (like "Pet Biscuit" for screen readers). */
pet:'Biscuit'
};
