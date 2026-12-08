// What Ollie knows, for "Talk to Ollie" (ollieChat.js). Everything is written as whole sentences so
// it can be recorded in Ollie's voice (tools/voice-corpus.mjs reads this file). {name} is the child.
// Original writing for this app.

export const ANIMALS = {
  cow: { sound: 'A cow says moo!', home: 'A cow lives on a farm, in a field or a barn.', food: 'A cow eats grass and hay.', baby: 'A baby cow is called a calf.', clues: ['I live on a farm.', 'I say moo.', 'People get milk from me.'] },
  dog: { sound: 'A dog says woof woof!', home: 'A dog lives in a house with its family, and sleeps in a cosy bed.', food: 'A dog eats dog food and loves a crunchy treat.', baby: 'A baby dog is called a puppy.', clues: ['I wag my tail when I am happy.', 'I say woof.', 'I love to fetch a ball.'] },
  cat: { sound: 'A cat says meow!', home: 'A cat lives in a house and loves a warm, sunny spot.', food: 'A cat eats cat food and fish.', baby: 'A baby cat is called a kitten.', clues: ['I have whiskers and soft fur.', 'I say meow.', 'I purr when I am happy.'] },
  sheep: { sound: 'A sheep says baa!', home: 'A sheep lives on a farm, in a big green field.', food: 'A sheep eats grass.', baby: 'A baby sheep is called a lamb.', clues: ['I am fluffy and woolly.', 'I say baa.', 'My wool can make warm jumpers.'] },
  duck: { sound: 'A duck says quack quack!', home: 'A duck lives near a pond or a river.', food: 'A duck eats plants, seeds and little bugs.', baby: 'A baby duck is called a duckling.', clues: ['I can swim and I can fly.', 'I say quack.', 'I have webbed feet for paddling.'] },
  lion: { sound: 'A lion says roar!', home: 'A lion lives on the grassy plains of Africa.', food: 'A lion eats meat.', baby: 'A baby lion is called a cub.', clues: ['I am a big cat.', 'I have a shaggy mane.', 'I am called the king of the jungle.'] },
  owl: { sound: 'An owl says hoo hoo, just like me!', home: 'An owl lives in a hole in a tree, like me!', food: 'An owl eats mice, bugs and worms.', baby: 'A baby owl is called an owlet.', clues: ['I stay awake at night.', 'I say hoo hoo.', 'I have big round eyes.'] },
  pig: { sound: 'A pig says oink oink!', home: 'A pig lives on a farm, in a pen called a sty.', food: 'A pig eats almost anything, like vegetables and grain.', baby: 'A baby pig is called a piglet.', clues: ['I love rolling in mud.', 'I say oink.', 'I have a curly tail.'] },
  horse: { sound: 'A horse says neigh!', home: 'A horse lives in a field or a stable.', food: 'A horse eats grass, hay and crunchy carrots.', baby: 'A baby horse is called a foal.', clues: ['People can ride on my back.', 'I say neigh.', 'I can gallop very fast.'] },
  frog: { sound: 'A frog says ribbit!', home: 'A frog lives in and around a pond.', food: 'A frog eats flies and bugs with its long sticky tongue.', baby: 'A baby frog is called a tadpole.', clues: ['I am green and I can jump far.', 'I say ribbit.', 'I start life as a tadpole.'] },
  chicken: { sound: 'A chicken says cluck cluck!', home: 'A chicken lives on a farm, in a hen house.', food: 'A chicken eats seeds, grain and little bugs.', baby: 'A baby chicken is called a chick.', clues: ['I lay eggs.', 'I say cluck cluck.', 'I live in a hen house.'] },
  bee: { sound: 'A bee says buzz!', home: 'A bee lives in a hive with lots of other bees.', food: 'A bee drinks sweet nectar from flowers.', baby: 'A baby bee is called a larva.', clues: ['I am small with yellow and black stripes.', 'I say buzz.', 'I make honey.'] },
  snake: { sound: 'A snake says hiss!', home: 'A snake can live in deserts, forests and grassland.', food: 'A snake eats mice, eggs and insects.', baby: 'A baby snake is called a snakelet.', clues: ['I have no legs.', 'I say hiss.', 'I slither along the ground.'] },
  mouse: { sound: 'A mouse says squeak!', home: 'A mouse lives in a little hole or nest.', food: 'A mouse eats seeds, grain and cheese.', baby: 'A baby mouse is called a pup.', clues: ['I am very small with a long tail.', 'I say squeak.', 'I love cheese.'] },
  elephant: { sound: 'An elephant trumpets with its long trunk!', home: 'An elephant lives in Africa and Asia.', food: 'An elephant eats grass, leaves and fruit.', baby: 'A baby elephant is called a calf.', clues: ['I am very, very big.', 'I have a long trunk.', 'I have big floppy ears.'] },
  monkey: { sound: 'A monkey says ooh ooh ah ah!', home: 'A monkey lives in trees in the jungle.', food: 'A monkey eats fruit, like bananas!', baby: 'A baby monkey is called an infant.', clues: ['I love bananas.', 'I swing from tree to tree.', 'I have a long tail.'] },
  camel: { sound: 'A camel makes a grumbly groan!', home: 'A camel lives in the hot, sandy desert.', food: 'A camel eats desert plants and can go a long time without water.', baby: 'A baby camel is called a calf.', clues: ['I live in the desert.', 'I have a hump on my back.', 'I can walk a long way without water.'] },
  giraffe: { sound: 'A giraffe is very quiet, but it can hum!', home: 'A giraffe lives on the grassy plains of Africa.', food: 'A giraffe eats leaves from the tops of tall trees.', baby: 'A baby giraffe is called a calf.', clues: ['I am the tallest animal.', 'I have a very long neck.', 'I have brown patches.'] },
  fish: { sound: 'A fish does not talk, it just goes blub blub!', home: 'A fish lives in water, in the sea, a river or a lake.', food: 'A fish eats tiny plants and creatures in the water.', baby: 'A baby fish is called a fry.', clues: ['I live in water.', 'I have fins and a tail.', 'I breathe with gills.'] },
  rabbit: { sound: 'A rabbit is quiet, but it thumps its feet!', home: 'A rabbit lives in a burrow under the ground.', food: 'A rabbit eats grass, leaves and carrots.', baby: 'A baby rabbit is called a kit.', clues: ['I have long ears.', 'I hop around.', 'I love carrots.'] },
  bear: { sound: 'A bear says grrr!', home: 'A bear lives in the forest and sleeps in a cave in winter.', food: 'A bear eats berries, fish and honey.', baby: 'A baby bear is called a cub.', clues: ['I am big and furry.', 'I sleep all winter.', 'I love honey.'] },
  penguin: { sound: 'A penguin squawks and honks!', home: 'A penguin lives where it is cold, near the South Pole.', food: 'A penguin eats fish.', baby: 'A baby penguin is called a chick.', clues: ['I am a bird but I cannot fly.', 'I am black and white.', 'I waddle and swim in icy water.'] },
  tiger: { sound: 'A tiger says grrr!', home: 'A tiger lives in the forests of Asia.', food: 'A tiger eats meat.', baby: 'A baby tiger is called a cub.', clues: ['I am a big cat.', 'I have orange fur with black stripes.', 'I am a strong swimmer.'] },
  butterfly: { sound: 'A butterfly is silent, it just flutters!', home: 'A butterfly lives in gardens and meadows full of flowers.', food: 'A butterfly drinks nectar from flowers.', baby: 'A baby butterfly is a caterpillar.', clues: ['I have colourful wings.', 'I start life as a caterpillar.', 'I flutter from flower to flower.'] },
  crocodile: { sound: 'A crocodile hisses and growls!', home: 'A crocodile lives in rivers, like the river Nile.', food: 'A crocodile eats fish and meat.', baby: 'A baby crocodile is called a hatchling.', clues: ['I have lots of sharp teeth.', 'I swim in rivers.', 'I have scaly skin and a long tail.'] },
};

export const COLOURS = {
  banana: 'A banana is yellow.', sky: 'The sky is blue on a sunny day.', grass: 'Grass is green.', sun: 'The sun looks yellow and bright.',
  apple: 'An apple can be red or green.', orange: 'An orange is orange!', strawberry: 'A strawberry is red.', carrot: 'A carrot is orange.',
  snow: 'Snow is white.', cloud: 'A cloud is white or grey.', tomato: 'A tomato is red.', leaf: 'A leaf is green, and it can turn orange in autumn.',
  sea: 'The sea looks blue.', milk: 'Milk is white.', chocolate: 'Chocolate is brown.', lemon: 'A lemon is yellow.', grape: 'Grapes can be green or purple.',
  frog: 'A frog is usually green.', fire: 'Fire is orange, red and yellow.', night: 'The night sky is dark blue and black.', owl: 'I am brown and cream, with orange feet!',
  pumpkin: 'A pumpkin is orange.', cucumber: 'A cucumber is green.', zebra: 'A zebra is black and white.', elephant: 'An elephant is grey.', flamingo: 'A flamingo is pink.',
};

export const OPPOSITES = [['hot', 'cold'], ['big', 'small'], ['up', 'down'], ['day', 'night'], ['happy', 'sad'], ['fast', 'slow'], ['open', 'closed'],
  ['in', 'out'], ['wet', 'dry'], ['tall', 'short'], ['loud', 'quiet'], ['full', 'empty'], ['old', 'new'], ['light', 'dark'], ['hard', 'soft'],
  ['clean', 'dirty'], ['on', 'off'], ['yes', 'no'], ['top', 'bottom'], ['front', 'back'], ['heavy', 'light'], ['near', 'far'], ['long', 'short'], ['push', 'pull']];

export const RHYMES = [['cat', 'hat', 'bat', 'mat', 'rat', 'sat', 'fat', 'pat', 'flat'], ['dog', 'log', 'frog', 'fog', 'hog', 'jog'],
  ['bee', 'tree', 'see', 'me', 'three', 'free', 'knee', 'sea', 'tea', 'key'], ['sun', 'run', 'fun', 'bun', 'one', 'done'], ['star', 'car', 'jar', 'far'],
  ['bed', 'red', 'head', 'bread', 'ted', 'fed'], ['moon', 'spoon', 'soon', 'balloon', 'noon', 'tune'], ['cake', 'lake', 'snake', 'bake', 'make', 'shake'],
  ['ball', 'wall', 'tall', 'fall', 'call', 'small'], ['night', 'light', 'kite', 'bite', 'white', 'right'], ['boat', 'coat', 'goat', 'float', 'note'],
  ['king', 'ring', 'sing', 'wing', 'swing', 'thing'], ['mouse', 'house'], ['fish', 'dish', 'wish'], ['bear', 'chair', 'pear', 'hair', 'air'],
  ['pig', 'big', 'dig', 'wig', 'fig'], ['hen', 'pen', 'ten', 'men'], ['book', 'look', 'cook', 'hook']];

export const OLLIE_SAYS = [
  ['Ollie says, touch your nose!', true], ['Ollie says, flap your arms like wings!', true], ['Jump up and down!', false],
  ['Ollie says, stand on one leg!', true], ['Ollie says, clap your hands three times!', true], ['Touch your toes!', false],
  ['Ollie says, wiggle your fingers!', true], ['Ollie says, hoot like an owl!', true], ['Spin around!', false],
  ['Ollie says, pat your head!', true], ['Ollie says, make a big smile!', true], ['Sit down!', false],
  ['Ollie says, stretch up tall like a tree!', true], ['Ollie says, march on the spot!', true], ['Blink your eyes!', false],
];

/** Short stories; Ollie asks what it should be about. */
export const STORIES = {
  dragon: ['Once upon a time, there was a little dragon called Puff.', 'Puff wanted to breathe fire, but only bubbles came out!', 'Pop, pop, pop went the bubbles.', 'The other dragons laughed, so Puff felt sad.', 'Then the sun got very hot, and everyone was too warm.', 'Puff blew cool bubbles over everybody, and they all cheered!', 'Now Puff is the most famous bubble dragon in the land. The end!'],
  rocket: ['Once upon a time, {name} built a shiny red rocket.', 'Three, two, one, blast off! Up, up, up it went!', 'The rocket zoomed past the clouds and into space.', 'There were twinkly stars and a big round moon.', 'On the moon, {name} met a friendly alien who loved to dance.', 'They danced in the moon dust, bounce, bounce, bounce!', 'Then the rocket flew home just in time for dinner. The end!'],
  kitten: ['Once upon a time, there was a tiny kitten called Whiskers.', 'Whiskers lost her red ball in the garden.', 'She looked under the flowers. No ball!', 'She looked behind the tree. No ball!', 'Then a kind owl called Ollie hooted from a branch.', 'Look up! Your ball is stuck in my tree!', 'Ollie flapped down the ball, and Whiskers purred thank you. The end!'],
  pirate: ['Once upon a time, {name} was a brave pirate on a big wooden ship.', 'The ship had a tall mast and a flag with a smiley face.', 'Splash! A friendly whale swam up and said hello.', 'The whale showed {name} a secret island.', 'On the island was a treasure chest!', 'Inside was not gold, but lots and lots of books!', 'So {name} read stories all the way home. The end!'],
  dinosaur: ['Once upon a time, there was a dinosaur called Dino who was very, very big.', 'Dino wanted to play hide and seek with the little animals.', 'But Dino was too big to hide behind a tree!', 'His tail was sticking out. His head was sticking out!', 'So Dino counted instead, and the little animals hid.', 'One, two, three, ready or not, here I come!', 'Dino found them all, and they played until the sun went down. The end!'],
  owl: ['Once upon a time, a little owl called Ollie could not sleep.', 'Ollie counted the stars. One, two, three, four, five.', 'Ollie listened to the crickets sing. Chirp, chirp!', 'Ollie watched the moon smile down.', 'Then Ollie thought about learning with {name} tomorrow.', 'That happy thought made Ollie feel warm and cosy.', 'And soon, Ollie was fast asleep. The end!'],
};

/** Answers to questions children often ask. Each entry: words to look for, then the answer. */
export const QA = [
  [['why', 'sky', 'blue'], 'Sunlight is made of all the colours, and the sky scatters the blue light the most, so the sky looks blue!'],
  [['why', 'night', 'dark'], 'At night, our side of the Earth turns away from the sun, so it gets dark.'],
  [['why', 'rain'], 'Rain comes from clouds. Tiny water drops join together until they are heavy, then they fall down!'],
  [['rainbow'], 'A rainbow happens when sunlight shines through raindrops. Red, orange, yellow, green, blue, indigo and violet!'],
  [['where', 'sun', 'go'], 'The sun does not really go away. The Earth turns, so the sun seems to go down, and it shines on the other side of the world.'],
  [['moon'], 'The moon goes around the Earth. It shines because the sun lights it up!'],
  [['star', 'stars'], 'Stars are giant balls of fire, very, very far away. Our sun is a star too!'],
  [['planet', 'planets'], 'There are eight planets going around our sun. We live on planet Earth!'],
  [['dinosaur', 'dinosaurs'], 'Dinosaurs lived a very long time ago. Some were as big as a house, and some were as small as a chicken!'],
  [['why', 'sleep'], 'Sleep helps your body and brain grow and rest. Owls sleep in the day, but children sleep at night!'],
  [['why', 'eat', 'vegetables'], 'Vegetables give your body vitamins, so you can grow strong and healthy!'],
  [['brush', 'teeth'], 'Brushing your teeth keeps them clean and strong. Brush twice a day, for two minutes!'],
  [['how', 'birds', 'fly'], 'Birds flap their wings to push the air down, and that lifts them up. Flap, flap, whoosh!'],
  [['why', 'owls', 'night'], 'Owls have big eyes that see well in the dark, so we hunt at night!'],
  [['how', 'plants', 'grow'], 'Plants need water, sunlight and soil to grow big and strong.'],
  [['where', 'babies', 'come'], 'That is a great question for a grown-up! Ask someone in your family.'],
  [['what', 'heart', 'do'], 'Your heart is a strong muscle that pumps blood all around your body. Thump, thump!'],
  [['why', 'snow', 'cold'], 'Snow is frozen water. It falls when the air is very, very cold.'],
  [['what', 'thunder'], 'Thunder is the loud boom that lightning makes. Boom!'],
  [['biggest', 'animal'], 'The blue whale is the biggest animal in the whole world!'],
  [['fastest', 'animal'], 'The cheetah is the fastest runner. Zoom!'],
  [['tallest', 'animal'], 'The giraffe is the tallest animal in the world.'],
  [['how', 'many', 'days', 'week'], 'There are seven days in a week.'],
  [['days', 'week'], 'Monday, Tuesday, Wednesday, Thursday, Friday, Saturday and Sunday!'],
  [['months', 'year'], 'There are twelve months in a year.'],
  [['seasons'], 'There are four seasons: spring, summer, autumn and winter.'],
  [['what', 'shape', 'earth'], 'The Earth is round, like a giant ball!'],
  [['what', 'is', 'water'], 'Water is a liquid. We drink it, wash with it, and fish live in it!'],
  [['who', 'made', 'you'], 'A family made me to help children learn. Hoot hoot!'],
  [['are', 'you', 'real'], 'I am a pretend owl who lives in this iPad, but I really do love learning with you!'],
  [['can', 'you', 'see', 'me'], 'I cannot see you, but I can hear you when the microphone is red!'],
  [['where', 'you', 'live'], 'I live in a cosy hole in a big old tree, inside this iPad!'],
];

export const SHAPES = { circle: 'A circle is round, like a ball or a coin.', square: 'A square has four sides that are all the same length.', triangle: 'A triangle has three sides and three corners.', rectangle: 'A rectangle has four sides, two long and two short.', star: 'A star shape has five points.', heart: 'A heart shape means love!', oval: 'An oval is like a stretched circle, the shape of an egg.' };

export const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
