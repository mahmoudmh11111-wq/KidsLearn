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
