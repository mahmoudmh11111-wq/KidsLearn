// Everything Ollie says. {name} is the child's name, {title} the lesson title, {word} a key word.
export const LINES = {
  cheer: [
    'Hoot hoot hooray!', 'You\'re owl-some!', 'Whoo-hoo! You got it!', 'Feather-tastic!', 'Twit-twoo, well done you!',
    'Wow! You\'re a wise little owl!', 'That\'s hoot-iful!', 'Super-duper!', 'You make my feathers tingle!',
    'High wing! Brilliant!', 'Yes yes YES!', 'Clever clogs!', 'Boom! Nailed it!', 'My tufts are wiggling with joy!',
    'Correct-a-mundo!', 'You\'re on fire! In a good way!',
  ],
  cheerName: ['Great job, {name}!', '{name}, you\'re a superstar!', 'Owl-standing, {name}!', 'Wow, {name}! Hoo-ray!', 'Feather-tastic, {name}!'],
  encourage: [
    'Hoo-hmm... not quite!', 'Oopsie! Try again!', 'Almost! You can do it!', 'Let\'s have another look!',
    'Nearly! Wiggle your brain and try again!', 'Not that one! Have another go!', 'Hmm, think again, my friend!',
    'Owls make mistakes too! Try again!',
  ],
  streak: { 3: '3 in a row! Hoot hoot!', 5: '5 in a row! You\'re a superstar!', 8: '8 in a row! Unstoppable owl power!' },
  yum: ['Yum yum! Delicious!', 'Munch munch! My favourite!', 'Mmm! Thank you!', 'Crunchy and correct!', 'Tasty! More please!', 'Scrumptious! Hoot hoot!', 'Ooh, that was the right snack!'],
  yuck: ['Yuck! That\'s not right!', 'Bleh! Not my snack!', 'Ptooey! Try another one!', 'Hmm, no thank you!', 'Eww! Feed me the right one!', 'Blah! My tummy says no!'],
  hungry: ['I\'m so hungry!', 'Feed me the right one!', 'Ooh, which one is tasty?', 'My tummy is rumbling!'],
  greetMorning: ['Good morning, {name}! Ready to learn?', 'Morning, {name}! Hoot hoot!'],
  greetAfternoon: ['Good afternoon, {name}! What shall we learn?', 'Hello, {name}! Let\'s have fun!'],
  greetEvening: ['Good evening, {name}! Time for a little learning?', 'Hoot hoot, {name}! Owls love the evening!'],
  lessonIntro: ['Let\'s learn about {title}!', 'Ooh, {title}! This is going to be fun!', 'Today\'s adventure: {title}! Let\'s go!', '{title}! I love this one!'],
  tickle: ['Hee hee! That tickles!', 'Hoot hoot!', 'Hello there!', 'You found me!', 'Boop! My beak!', 'Again! Again!'],
  wake: ['Huh? Oh! I was just resting my eyes!', 'I\'m awake! I\'m awake!', 'Hoo? Is it learning time?'],
  draw: ['Wow! What a masterpiece!', 'I love your colours!', 'You\'re a real artist!', 'Can I hang that on my tree?', 'Hoot! That\'s beautiful!', 'Amazing drawing! I\'m so proud of you!'],
  drawStart: ['Let\'s draw! Use any colours you like!', 'Grab a brush! Let\'s make something amazing!'],
  jokes: [
    'What do you call an owl magician? Hoo-dini!', 'Why was the owl so clever? Because he gave a hoot!',
    'What\'s an owl\'s favourite subject? Owl-gebra!', 'What do owls say when it rains? Too wet to woo!',
    'Why do owls love parties? They\'re always a hoot!', 'What do you call a scared owl? A who-dunnit!',
  ],
  // "Talk to Ollie" answers (ollieChat.js). Lines with {name} are recorded in parts; the name is made live.
  chat: {
    nothing: ['I didn\'t hear anything! Tap the big microphone and talk to me!', 'Hoo? Say something to me!'],
    unknown: ['Ooh, I\'m still learning that! Ask me for a joke, or say dance!', 'Hoo-hmm! Can you say it another way?', 'That sounds interesting! Ask me for an owl fact!'],
    hello: ['Hello, {name}! How are you today?', 'Hoo-hoo! Hi, {name}! How are you?', 'Hello hello! I\'m so happy to see you! How are you?'],
    howAreYou: ['I\'m feather-tastic, thank you! How are you?', 'I\'m super hooty today! How about you?'],
    feelGood: ['Yay! That makes my tufts wiggle!', 'Hooray! Happy owl, happy friend!', 'Wonderful! Let\'s have a happy dance!'],
    feelSad: ['Oh no. Here\'s a big fluffy owl hug!', 'I\'m sorry you feel that way. A grown-up hug helps too!', 'Big wing hug! Things will feel better soon.'],
    whoAmI: ['I\'m Ollie the owl! I live in a tree and I love learning with you!', 'My name is Ollie! I\'m a little owl who loves books and bugs!'],
    age: ['I\'m three owl years old! How old are you?', 'I\'m a young owl, only three! How old are you?'],
    mathsDone: ['Clever maths!', 'Number power!', 'Hoo-ray for maths!'],
    dance: ['Watch my wiggly owl dance!', 'Dance time! Wiggle wiggle!', 'Shake your feathers with me!'],
    sing: ['Hoo hoo hoo, la la la! I\'m a singing owl!', 'Tweet tweet, hoot hoot, that\'s my song!'],
    fly: ['Whoosh! Up I go!', 'Flap flap flap! I\'m flying!'],
    spin: ['Wheee! Round and round!', 'Spinny owl! I\'m dizzy!'],
    jump: ['Boing boing! Jumping owl!', 'Hop hop hop!'],
    sleep: ['Yawn! Good night! Sleep tight!', 'Shh, owl nap time!'],
    food: ['I love crunchy bugs! Yum! What do you like to eat?', 'My favourite snack is a juicy berry!'],
    colour: ['My favourite colour is brown, like my fluffy feathers!', 'I love orange, like my beak and feet!'],
    home: ['I live in a cosy hole in a big old tree!', 'My home is a tree with lots of leaves!'],
    friend: ['You\'re my learning buddy, {name}!', 'I love learning with you!', 'Hoot hoot! Friends forever!'],
    thanks: ['You\'re welcome!', 'Any time, my friend!'],
    sorry: ['That\'s okay! Everyone makes mistakes!', 'No problem! Big owl hug!'],
    learn: ['Let\'s learn! Tap the back arrow and pick a subject!', 'I love learning! Choose a lesson and I\'ll come too!'],
    play: ['Let\'s play! Try feeding me in a game!', 'Games are fun! Pick a lesson and press play!'],
    bye: ['Bye bye! Come back and talk to me soon!', 'See you later, alligator! Hoot hoot!'],
    yes: ['Yay!', 'Hooray!', 'Great!'],
    no: ['Okay! That\'s fine!', 'Hmm, okay!'],
  },
  facts: [
    'Fun fact: owls can turn their heads almost all the way round!', 'Fun fact: a group of owls is called a parliament!',
    'Fun fact: baby owls are called owlets!', 'Fun fact: owls fly very quietly, like a whisper!',
    'Fun fact: owls can\'t move their eyes, so they turn their heads!', 'Fun fact: some owls sleep in the day and play at night!',
  ],
};

export const pickLine = (list, vars = {}) => {
  const s = list[Math.floor(Math.random() * list.length)];
  return s.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
};
