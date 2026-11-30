"""Picture words and hand-made game sets used by build_content.py.

Young children can't read yet, so wherever a word has a clear picture we show an emoji.
The game sets below (sorting, story order, movement cards…) are written to match the
Oak Year 1 lessons they are attached to.
"""

EMOJI = {
    # animals
    "animal": "🐾", "animals": "🐾", "pet": "🐶", "pets": "🐶", "dog": "🐶", "puppy": "🐶", "cat": "🐱", "kitten": "🐱",
    "rabbit": "🐰", "mouse": "🐭", "hamster": "🐹", "horse": "🐴", "cow": "🐮", "pig": "🐷", "sheep": "🐑", "lamb": "🐑",
    "goat": "🐐", "goats": "🐐", "chicken": "🐔", "hen": "🐔", "duck": "🦆", "ducks": "🦆", "duckling": "🐥", "owl": "🦉",
    "penguin": "🐧", "budgie": "🦜", "parrot": "🦜", "eagle": "🦅", "bird": "🐦", "birds": "🐦", "robin": "🐦", "swan": "🦢",
    "flamingo": "🦩", "peacock": "🦚", "turkey": "🦃", "lion": "🦁", "tiger": "🐯", "bear": "🐻", "panda": "🐼", "koala": "🐨",
    "monkey": "🐵", "gorilla": "🦍", "elephant": "🐘", "giraffe": "🦒", "zebra": "🦓", "camel": "🐫", "hippo": "🦛",
    "rhino": "🦏", "fox": "🦊", "wolf": "🐺", "deer": "🦌", "squirrel": "🐿️", "hedgehog": "🦔", "bat": "🦇", "whale": "🐳",
    "dolphin": "🐬", "seal": "🦭", "fish": "🐟", "goldfish": "🐠", "shark": "🦈", "octopus": "🐙", "crab": "🦀",
    "frog": "🐸", "toad": "🐸", "newt": "🦎", "lizard": "🦎", "snake": "🐍", "crocodile": "🐊", "turtle": "🐢", "tortoise": "🐢",
    "dinosaur": "🦕", "snail": "🐌", "spider": "🕷️", "bee": "🐝", "butterfly": "🦋", "ladybird": "🐞", "ant": "🐜",
    "worm": "🪱", "caterpillar": "🐛", "amphibian": "🐸", "reptile": "🦎", "mammal": "🐶", "mammals": "🐶",
    "carnivore": "🥩", "herbivore": "🥬", "omnivore": "🍽️", "wild animal": "🦁", "troll": "👹", "giant": "🧌",
    "egg": "🥚", "eggs": "🥚", "feather": "🪶", "feathers": "🪶", "wings": "🪽", "wing": "🪽", "beak": "🐦", "scales": "🐟",
    "gills": "🐟", "fur": "🐻", "hair": "💇", "milk": "🥛", "live young": "🍼", "tail": "🐒", "claws": "🐾", "paw": "🐾",
    # body & senses
    "human": "🧒", "humans": "🧒", "body": "🧍", "body parts": "🧍", "human body": "🧍", "head": "🙂", "eye": "👁️", "eyes": "👀",
    "sight": "👀", "see": "👀", "ear": "👂", "ears": "👂", "hearing": "👂", "sound": "🔊", "nose": "👃", "smell": "👃",
    "mouth": "👄", "lips": "👄", "tongue": "👅", "taste": "👅", "teeth": "🦷", "tooth": "🦷", "hand": "✋", "hands": "✋",
    "finger": "☝️", "fingers": "🖐️", "touch": "✋", "skin": "✋", "arm": "💪", "arms": "💪", "leg": "🦵", "legs": "🦵",
    "foot": "🦶", "feet": "🦶", "knee": "🦵", "brain": "🧠", "heart": "❤️", "heartbeat": "💓", "lungs": "🫁", "breathing": "🫁",
    "bones": "🦴", "bone": "🦴", "skeleton": "💀", "muscles": "💪", "senses": "🖐️", "sense": "🖐️", "stomach": "🫃",
    # plants & nature
    "plant": "🪴", "plants": "🪴", "tree": "🌳", "trees": "🌳", "leaf": "🍃", "leaves": "🍂", "flower": "🌸", "flowers": "🌸",
    "petal": "🌸", "petals": "🌸", "root": "🫚", "roots": "🫚", "stem": "🌱", "seed": "🌰", "seeds": "🌰", "trunk": "🪵",
    "branch": "🌿", "branches": "🌿", "bark": "🪵", "evergreen": "🌲", "deciduous": "🍂", "wildflowers": "🌼",
    "daisy": "🌼", "sunflower": "🌻", "rose": "🌹", "tulip": "🌷", "dandelion": "🌼", "grass": "🌿", "acorn": "🌰",
    "conker": "🌰", "mushroom": "🍄", "bulb": "🧅", "fruit": "🍎", "apple": "🍎", "pumpkin": "🎃", "berries": "🫐",
    "beanstalk": "🌱", "beans": "🫘", "bean": "🫘", "forest": "🌲", "woods": "🌲", "garden": "🏡",
    # seasons & weather
    "season": "🗓️", "seasons": "🗓️", "spring": "🌷", "summer": "☀️", "autumn": "🍂", "winter": "⛄", "weather": "🌦️",
    "sun": "☀️", "sunny": "☀️", "sunshine": "☀️", "rain": "🌧️", "rainy": "🌧️", "cloud": "☁️", "cloudy": "☁️",
    "snow": "❄️", "snowy": "❄️", "ice": "🧊", "frost": "❄️", "wind": "💨", "windy": "💨", "storm": "⛈️", "fog": "🌫️",
    "rainbow": "🌈", "hot": "🔥", "cold": "🥶", "warm": "🌤️", "temperature": "🌡️", "thermometer": "🌡️", "rain gauge": "🌧️",
    "day": "🌞", "night": "🌙", "moon": "🌙", "star": "⭐", "stars": "⭐", "planet": "🪐", "space": "🚀", "day length": "🌅",
    "water": "💧", "sea": "🌊", "river": "🏞️", "ocean": "🌊", "puddle": "💧", "mountain": "⛰️", "desert": "🏜️", "island": "🏝️",
    "beach": "🏖️", "sand": "🏖️",
    # materials & objects
    "material": "🧱", "materials": "🧱", "wood": "🪵", "wooden": "🪵", "metal": "🔩", "plastic": "🧴", "glass": "🥛",
    "fabric": "🧵", "fabrics": "🧵", "paper": "📄", "cardboard": "📦", "rock": "🪨", "stone": "🪨", "brick": "🧱",
    "bricks": "🧱", "rubber": "🎈", "wool": "🧶", "cotton": "🧵", "clay": "🏺", "straw": "🌾", "sticks": "🥢",
    "waterproof": "☔", "transparent": "🪟", "opaque": "🧱", "recycle": "♻️", "reuse": "♻️", "reduce": "⬇️", "landfill": "🗑️",
    "spoon": "🥄", "cup": "☕", "chair": "🪑", "table": "🍽️", "window": "🪟", "door": "🚪", "umbrella": "☂️", "coat": "🧥",
    "wellies": "🥾", "boots": "🥾", "scarf": "🧣", "gloves": "🧤", "hat": "👒", "sunglasses": "🕶️", "sun cream": "🧴",
    "ball": "⚽", "kite": "🪁", "book": "📖", "books": "📚", "pencil": "✏️", "pen": "🖊️", "scissors": "✂️", "glue": "🧴",
    "key": "🔑", "bag": "🎒", "box": "📦", "bottle": "🍼", "bucket": "🪣", "car": "🚗", "bus": "🚌", "train": "🚆",
    "bike": "🚲", "boat": "⛵", "plane": "✈️", "house": "🏠", "home": "🏠", "school": "🏫", "bridge": "🌉", "castle": "🏰",
    "windmill": "🌬️", "puppet": "🧸", "sock": "🧦", "thread": "🧵", "needle": "🪡", "sewing": "🪡", "rope": "🪢",
    "sandwich": "🥪", "bread": "🍞", "butter": "🧈", "cheese": "🧀", "jam": "🍓", "cucumber": "🥒", "tomato": "🍅",
    "lettuce": "🥬", "ham": "🥓", "porridge": "🥣", "pot": "🍲", "food": "🍎", "meat": "🥩", "honey": "🍯", "carrot": "🥕",
    "banana": "🍌", "orange": "🍊", "grapes": "🍇", "cake": "🎂", "pizza": "🍕", "milkshake": "🥤",
    # people & places
    "family": "👨‍👩‍👧", "mum": "👩", "mother": "👩", "dad": "👨", "father": "👨", "baby": "👶", "grandma": "👵", "grandad": "👴",
    "friend": "🧑‍🤝‍🧑", "friends": "🧑‍🤝‍🧑", "teacher": "🧑‍🏫", "doctor": "🧑‍⚕️", "nurse": "🧑‍⚕️", "firefighter": "🧑‍🚒",
    "police": "👮", "farmer": "🧑‍🌾", "chef": "🧑‍🍳", "scientist": "🧑‍🔬", "artist": "🧑‍🎨", "engineer": "👷", "king": "🤴",
    "queen": "👸", "princess": "👸", "prince": "🤴", "superhero": "🦸", "superheroes": "🦸", "heroes": "🦸", "hero": "🦸",
    "wizard": "🧙", "witch": "🧙", "astronaut": "🧑‍🚀", "pirate": "🏴‍☠️", "explorer": "🧭", "community": "🏘️",
    "city": "🏙️", "town": "🏘️", "village": "🏡", "country": "🗺️", "map": "🗺️", "world": "🌍", "shop": "🏪", "park": "🛝",
    "zoo": "🦁", "farm": "🚜", "hospital": "🏥", "library": "📚", "museum": "🏛️", "postcard": "💌", "letter": "✉️",
    # feelings
    "happy": "😀", "happiness": "😀", "sad": "😢", "angry": "😠", "scared": "😨", "afraid": "😨", "surprised": "😮",
    "excited": "🤩", "tired": "😴", "calm": "😌", "brave": "🦁", "kind": "🤗", "proud": "😊", "worried": "😟",
    "feeling": "💗", "feelings": "💗", "emotion": "💗", "emotions": "💗", "love": "❤️",
    # school words
    "question": "❓", "question mark": "❓", "full stop": "⏺️", "exclamation mark": "❗", "capital letter": "🔠",
    "lower case letter": "🔡", "sentence": "📝", "word": "🔤", "words": "🔤", "poem": "📜", "rhyme": "🎶", "story": "📖",
    "song": "🎵", "sing": "🎤", "singing": "🎤", "listen": "👂", "listening": "👂", "speak": "🗣️", "speaking": "🗣️",
    "read": "📖", "reading": "📖", "write": "✍️", "writing": "✍️", "draw": "✏️", "drawing": "✏️", "paint": "🖌️",
    "painting": "🎨", "paintbrush": "🖌️", "colour": "🎨", "colours": "🎨", "palette": "🎨", "pattern": "🔁", "patterns": "🔁",
    "shape": "🔷", "shapes": "🔷", "line": "📏", "circle": "⚪", "square": "🟥", "triangle": "🔺", "rectangle": "▭",
    "cube": "🧊", "sphere": "⚽", "cone": "🍦", "cylinder": "🥫", "cuboid": "📦", "pyramid": "🔺", "texture": "🧶",
    "print": "🖨️", "collage": "🖼️", "sculpture": "🗿", "weaving": "🧶", "loom": "🧶", "chalk": "🖍️", "crayon": "🖍️",
    "charcoal": "✏️", "ink": "🖋️", "watercolour": "💧", "computer": "💻", "keyboard": "⌨️", "mouse click": "🖱️",
    "typing": "⌨️", "program": "🧩", "algorithm": "🧩", "command": "▶️", "commands": "▶️", "sprite": "🐱", "animation": "🎞️",
    "undo": "↩️", "delete": "⌫", "backspace": "⌫", "spacebar": "␣", "enter": "↵", "music": "🎵", "beat": "🥁",
    "pulse": "💓", "rhythm": "🥁", "drum": "🥁", "instrument": "🎻", "percussion": "🥁", "pitch": "🎼", "melody": "🎶",
    "note": "🎵", "tempo": "⏱️", "fast": "🐇", "slow": "🐢", "loud": "📢", "quiet": "🤫", "soft": "🤫", "high": "⬆️",
    "low": "⬇️", "echo": "🔁", "conductor": "🎼", "dance": "💃", "run": "🏃", "running": "🏃", "jump": "🦘", "jumping": "🦘",
    "hop": "🐇", "hopping": "🐇", "skipping": "🤸", "throw": "🤾", "throwing": "🤾", "catch": "🧤", "catching": "🧤",
    "kick": "⚽", "dribble": "⛹️", "dribbling": "⛹️", "balance": "🧘", "roll": "🎳", "rolling": "🎳", "team": "👫",
    "partner": "🧑‍🤝‍🧑", "race": "🏁", "target": "🎯", "exercise": "🏋️", "game": "🎲", "games": "🎲", "racket": "🏸",
    "bat": "🏏", "time": "⏰", "clock": "🕰️", "clock face": "🕰️", "hour": "🕐", "o'clock": "🕐", "half past": "🕜",
    "morning": "🌅", "afternoon": "🌤️", "evening": "🌇", "midday": "🕛", "week": "🗓️", "month": "📅", "year": "📆",
    "birthday": "🎂", "coins": "🪙", "coin": "🪙", "money": "🪙", "count": "🔢", "number": "🔢", "numbers": "🔢",
    "zero": "0️⃣", "add": "➕", "addition": "➕", "subtract": "➖", "subtraction": "➖", "equals": "🟰", "double": "✌️",
    "half": "🌗", "whole": "⚪", "more": "⬆️", "fewer": "⬇️", "longer": "📏", "shorter": "📏", "heavier": "🏋️",
    "lighter": "🪶", "full": "🫙", "empty": "🫙", "left": "⬅️", "right": "➡️", "up": "⬆️", "down": "⬇️", "turn": "🔄",
    "fire": "🔥", "firework": "🎆", "fireworks": "🎆", "light": "💡", "dark": "🌑", "shadow": "👤", "reflection": "🪞",
    "rocket": "🚀", "bed": "🛏️", "toys": "🧸", "toy": "🧸", "phone": "📱", "television": "📺", "camera": "📷",
    "photograph": "📷", "photo": "📷", "crown": "👑", "flag": "🚩", "ship": "🚢", "pyramids": "🔺", "nile": "🏞️",
}

# Words that should never get a picture (too abstract or misleading).
NO_EMOJI = {"compare", "describe", "identify", "group", "sort", "name", "observe", "structure", "feature", "common",
            "familiar", "change", "label", "suitable", "results", "investigate", "properties", "object", "career"}


def emoji_for(text):
    """Best emoji for a short word/phrase, or None."""
    if not text:
        return None
    t = text.strip().lower().strip(".!?,:;'\"")
    for art in ("a ", "an ", "the ", "some "):
        if t.startswith(art):
            t = t[len(art):]
    if t in NO_EMOJI:
        return None
    if t in EMOJI:
        return EMOJI[t]
    for cand in (t[:-1] if t.endswith("s") else None, t[:-2] if t.endswith("es") else None,
                 t[:-3] + "y" if t.endswith("ies") else None):
        if cand and cand in EMOJI:
            return EMOJI[cand]
    words = t.split()
    if 1 < len(words) <= 3:
        for w in reversed(words):
            e = EMOJI.get(w) or (EMOJI.get(w[:-1]) if w.endswith("s") else None)
            if e and w not in NO_EMOJI:
                return e
    return None


# ---------------------------------------------------------------------------
# Sorting games: bins and items, matched to lessons by title words.

def _items(pairs):
    return [{"t": t, "e": e, "bin": b} for (t, e, b) in pairs]

SORTS = {
    "mammals": {"title": "Mammal or not?", "bins": [{"t": "Mammal", "e": "🐶"}, {"t": "Not a mammal", "e": "🐟"}], "items": _items([
        ("dog", "🐶", 0), ("cow", "🐮", 0), ("lion", "🦁", 0), ("whale", "🐳", 0), ("mouse", "🐭", 0), ("human", "🧒", 0),
        ("bat", "🦇", 0), ("horse", "🐴", 0), ("fish", "🐟", 1), ("frog", "🐸", 1), ("snake", "🐍", 1), ("owl", "🦉", 1),
        ("crocodile", "🐊", 1), ("duck", "🦆", 1)])},
    "birds-reptiles": {"title": "Bird or reptile?", "bins": [{"t": "Bird", "e": "🐦"}, {"t": "Reptile", "e": "🦎"}], "items": _items([
        ("owl", "🦉", 0), ("penguin", "🐧", 0), ("parrot", "🦜", 0), ("duck", "🦆", 0), ("eagle", "🦅", 0), ("chicken", "🐔", 0),
        ("snake", "🐍", 1), ("lizard", "🦎", 1), ("crocodile", "🐊", 1), ("tortoise", "🐢", 1), ("dinosaur", "🦕", 1)])},
    "fish-amphibians": {"title": "Fish or amphibian?", "bins": [{"t": "Fish", "e": "🐟"}, {"t": "Amphibian", "e": "🐸"}], "items": _items([
        ("goldfish", "🐠", 0), ("shark", "🦈", 0), ("clownfish", "🐠", 0), ("salmon", "🐟", 0), ("pufferfish", "🐡", 0),
        ("frog", "🐸", 1), ("toad", "🐸", 1), ("newt", "🦎", 1), ("salamander", "🦎", 1)])},
    "animal-groups": {"title": "Which animal group?", "bins": [{"t": "Mammal", "e": "🐶"}, {"t": "Bird", "e": "🐦"}, {"t": "Fish", "e": "🐟"}], "items": _items([
        ("cat", "🐱", 0), ("elephant", "🐘", 0), ("rabbit", "🐰", 0), ("monkey", "🐵", 0), ("owl", "🦉", 1), ("penguin", "🐧", 1),
        ("swan", "🦢", 1), ("parrot", "🦜", 1), ("shark", "🦈", 2), ("goldfish", "🐠", 2), ("pufferfish", "🐡", 2)])},
    "pets-wild": {"title": "Pet or wild animal?", "bins": [{"t": "Pet", "e": "🏠"}, {"t": "Wild", "e": "🌳"}], "items": _items([
        ("dog", "🐶", 0), ("cat", "🐱", 0), ("rabbit", "🐰", 0), ("hamster", "🐹", 0), ("goldfish", "🐠", 0), ("budgie", "🦜", 0),
        ("lion", "🦁", 1), ("tiger", "🐯", 1), ("fox", "🦊", 1), ("bear", "🐻", 1), ("giraffe", "🦒", 1), ("shark", "🦈", 1)])},
    "diet": {"title": "What do they eat?", "bins": [{"t": "Plants (herbivore)", "e": "🥬"}, {"t": "Meat (carnivore)", "e": "🥩"}, {"t": "Both (omnivore)", "e": "🍽️"}], "items": _items([
        ("cow", "🐮", 0), ("rabbit", "🐰", 0), ("giraffe", "🦒", 0), ("horse", "🐴", 0), ("lion", "🦁", 1), ("shark", "🦈", 1),
        ("tiger", "🐯", 1), ("eagle", "🦅", 1), ("human", "🧒", 2), ("bear", "🐻", 2), ("pig", "🐷", 2), ("chicken", "🐔", 2)])},
    "autumn-winter": {"title": "Autumn or winter?", "bins": [{"t": "Autumn", "e": "🍂"}, {"t": "Winter", "e": "⛄"}], "items": _items([
        ("falling leaves", "🍂", 0), ("conkers", "🌰", 0), ("pumpkins", "🎃", 0), ("mushrooms", "🍄", 0), ("windy days", "💨", 0),
        ("snow", "❄️", 1), ("snowman", "⛄", 1), ("ice", "🧊", 1), ("bare trees", "🪵", 1), ("woolly scarf", "🧣", 1), ("gloves", "🧤", 1)])},
    "spring-summer": {"title": "Spring or summer?", "bins": [{"t": "Spring", "e": "🌷"}, {"t": "Summer", "e": "☀️"}], "items": _items([
        ("blossom", "🌸", 0), ("tulips", "🌷", 0), ("lambs", "🐑", 0), ("ducklings", "🐥", 0), ("buds", "🌱", 0),
        ("hot sun", "☀️", 1), ("ice cream", "🍦", 1), ("beach", "🏖️", 1), ("sunglasses", "🕶️", 1), ("strawberries", "🍓", 1)])},
    "seasons": {"title": "Which season?", "bins": [{"t": "Spring", "e": "🌷"}, {"t": "Summer", "e": "☀️"}, {"t": "Autumn", "e": "🍂"}, {"t": "Winter", "e": "⛄"}], "items": _items([
        ("blossom", "🌸", 0), ("lambs", "🐑", 0), ("ice cream", "🍦", 1), ("beach", "🏖️", 1), ("falling leaves", "🍂", 2),
        ("pumpkins", "🎃", 2), ("snowman", "⛄", 3), ("woolly scarf", "🧣", 3)])},
    "weather-clothes": {"title": "What should we wear?", "bins": [{"t": "Hot and sunny", "e": "☀️"}, {"t": "Cold and snowy", "e": "❄️"}, {"t": "Rainy", "e": "🌧️"}], "items": _items([
        ("sunglasses", "🕶️", 0), ("sun hat", "👒", 0), ("shorts", "🩳", 0), ("scarf", "🧣", 1), ("gloves", "🧤", 1), ("coat", "🧥", 1),
        ("umbrella", "☂️", 2), ("wellies", "🥾", 2), ("raincoat", "🧥", 2)])},
    "senses": {"title": "Which sense?", "bins": [{"t": "Sight", "e": "👀"}, {"t": "Hearing", "e": "👂"}, {"t": "Smell", "e": "👃"}, {"t": "Taste", "e": "👅"}, {"t": "Touch", "e": "✋"}], "items": _items([
        ("rainbow", "🌈", 0), ("stars", "⭐", 0), ("drum", "🥁", 1), ("bell", "🔔", 1), ("flower scent", "🌸", 2), ("smoke", "💨", 2),
        ("lemon", "🍋", 3), ("ice cream", "🍦", 3), ("soft teddy", "🧸", 4), ("prickly cactus", "🌵", 4)])},
    "body-inside-outside": {"title": "Inside or outside the body?", "bins": [{"t": "Outside", "e": "🧍"}, {"t": "Inside", "e": "🫀"}], "items": _items([
        ("hand", "✋", 0), ("nose", "👃", 0), ("ear", "👂", 0), ("foot", "🦶", 0), ("eye", "👁️", 0), ("brain", "🧠", 1), ("heart", "❤️", 1),
        ("lungs", "🫁", 1), ("bones", "🦴", 1), ("stomach", "🫃", 1)])},
    "trees": {"title": "Evergreen or deciduous?", "bins": [{"t": "Evergreen (keeps its leaves)", "e": "🌲"}, {"t": "Deciduous (loses its leaves)", "e": "🍂"}], "items": _items([
        ("pine tree", "🌲", 0), ("holly", "🌿", 0), ("fir tree", "🎄", 0), ("palm tree", "🌴", 0), ("oak tree", "🌳", 1),
        ("apple tree", "🍎", 1), ("horse chestnut", "🌰", 1), ("maple tree", "🍁", 1)])},
    "plant-or-not": {"title": "Plant or animal?", "bins": [{"t": "Plant", "e": "🪴"}, {"t": "Animal", "e": "🐾"}], "items": _items([
        ("sunflower", "🌻", 0), ("tree", "🌳", 0), ("cactus", "🌵", 0), ("grass", "🌿", 0), ("tulip", "🌷", 0),
        ("bee", "🐝", 1), ("dog", "🐶", 1), ("fish", "🐟", 1), ("bird", "🐦", 1), ("snail", "🐌", 1)])},
    "materials": {"title": "What is it made of?", "bins": [{"t": "Wood", "e": "🪵"}, {"t": "Metal", "e": "🔩"}, {"t": "Plastic", "e": "🧴"}, {"t": "Glass", "e": "🪟"}, {"t": "Fabric", "e": "🧵"}], "items": _items([
        ("wooden chair", "🪑", 0), ("pencil", "✏️", 0), ("spoon", "🥄", 1), ("key", "🔑", 1), ("scissors", "✂️", 1), ("bucket", "🪣", 2),
        ("toy bricks", "🧱", 2), ("window", "🪟", 3), ("jar", "🫙", 3), ("t-shirt", "👕", 4), ("sock", "🧦", 4)])},
    "recycle": {"title": "Recycling bins", "bins": [{"t": "Paper and card", "e": "📦"}, {"t": "Plastic", "e": "🧴"}, {"t": "Glass", "e": "🍾"}, {"t": "Metal cans", "e": "🥫"}], "items": _items([
        ("newspaper", "📰", 0), ("cardboard box", "📦", 0), ("plastic bottle", "🧴", 1), ("yoghurt pot", "🥛", 1),
        ("glass bottle", "🍾", 2), ("jam jar", "🫙", 2), ("drinks can", "🥫", 3), ("food tin", "🥫", 3)])},
    "waterproof": {"title": "Waterproof or not?", "bins": [{"t": "Waterproof", "e": "☔"}, {"t": "Not waterproof", "e": "💦"}], "items": _items([
        ("plastic bag", "🛍️", 0), ("wellies", "🥾", 0), ("umbrella", "☂️", 0), ("foil", "🥫", 0), ("tissue", "🧻", 1), ("cotton sock", "🧦", 1),
        ("paper", "📄", 1), ("cardboard", "📦", 1)])},
    "transparent": {"title": "Can you see through it?", "bins": [{"t": "Transparent", "e": "🪟"}, {"t": "Opaque", "e": "🧱"}], "items": _items([
        ("window", "🪟", 0), ("glass of water", "🥛", 0), ("clear plastic bottle", "🧴", 0), ("glasses", "👓", 0),
        ("brick wall", "🧱", 1), ("book", "📕", 1), ("wooden door", "🚪", 1), ("cardboard box", "📦", 1)])},
    "hot-cold-colours": {"title": "Hot or cold colour?", "bins": [{"t": "Hot colours", "e": "🔥"}, {"t": "Cold colours", "e": "❄️"}], "items": _items([
        ("red", "🟥", 0), ("orange", "🟧", 0), ("yellow", "🟨", 0), ("blue", "🟦", 1), ("purple", "🟪", 1), ("green", "🟩", 1)])},
    "natural-manmade": {"title": "Natural or made by people?", "bins": [{"t": "Natural", "e": "🌿"}, {"t": "Made by people", "e": "🏭"}], "items": _items([
        ("wood", "🪵", 0), ("wool", "🧶", 0), ("stone", "🪨", 0), ("cotton", "🌱", 0), ("plastic", "🧴", 1), ("glass", "🪟", 1),
        ("paper", "📄", 1), ("brick", "🧱", 1)])},
    "strong-weak": {"title": "Strong enough for a bridge?", "bins": [{"t": "Strong", "e": "💪"}, {"t": "Not strong", "e": "🫧"}], "items": _items([
        ("metal", "🔩", 0), ("stone", "🪨", 0), ("bricks", "🧱", 0), ("thick wood", "🪵", 0), ("paper", "📄", 1), ("jelly", "🍮", 1),
        ("tissue", "🧻", 1), ("string", "🧵", 1)])},
    # English word classes
    "common-proper": {"title": "Common or proper noun?", "bins": [{"t": "Common noun", "e": "🐶"}, {"t": "Proper noun", "e": "🔠"}], "items": _items([
        ("dog", "🐶", 0), ("ball", "⚽", 0), ("house", "🏠", 0), ("apple", "🍎", 0), ("teacher", "🧑‍🏫", 0), ("London", "🏙️", 1),
        ("Monday", "📅", 1), ("Egypt", "🇪🇬", 1), ("Sam", "🧒", 1), ("Cairo", "🏙️", 1)])},
    "noun-verb": {"title": "Noun or verb?", "bins": [{"t": "Noun (a thing)", "e": "📦"}, {"t": "Verb (doing word)", "e": "🏃"}], "items": _items([
        ("cat", "🐱", 0), ("car", "🚗", 0), ("tree", "🌳", 0), ("cake", "🎂", 0), ("book", "📖", 0), ("run", "🏃", 1), ("jump", "🦘", 1),
        ("swim", "🏊", 1), ("sing", "🎤", 1), ("eat", "😋", 1), ("sleep", "😴", 1)])},
    "adjective-noun": {"title": "Adjective or noun?", "bins": [{"t": "Adjective (describing word)", "e": "🎨"}, {"t": "Noun (a thing)", "e": "📦"}], "items": _items([
        ("big", "🐘", 0), ("red", "🟥", 0), ("happy", "😀", 0), ("cold", "🥶", 0), ("tiny", "🐜", 0), ("spiky", "🦔", 0),
        ("ball", "⚽", 1), ("dog", "🐶", 1), ("hat", "🎩", 1), ("tree", "🌳", 1), ("sun", "☀️", 1)])},
    "adverb-adjective": {"title": "How do they do it? Adverb or adjective?", "bins": [{"t": "Adverb (how)", "e": "⏩"}, {"t": "Adjective (describes a thing)", "e": "🎨"}], "items": _items([
        ("quickly", "🐇", 0), ("slowly", "🐢", 0), ("loudly", "📢", 0), ("quietly", "🤫", 0), ("happily", "😀", 0),
        ("fluffy", "🐑", 1), ("tall", "🦒", 1), ("shiny", "✨", 1), ("wet", "💧", 1)])},
    "statement-question": {"title": "Statement or question?", "bins": [{"t": "Statement", "e": "⏺️"}, {"t": "Question", "e": "❓"}], "items": _items([
        ("The cat is black.", "🐈‍⬛", 0), ("I like apples.", "🍎", 0), ("It is raining.", "🌧️", 0), ("Where is my hat?", "👒", 1),
        ("Can you swim?", "🏊", 1), ("What is your name?", "🙂", 1)])},
    "question-command": {"title": "Question or command?", "bins": [{"t": "Question", "e": "❓"}, {"t": "Command (bossy)", "e": "👉"}], "items": _items([
        ("Can you jump?", "🦘", 0), ("Is it hot?", "☀️", 0), ("Who is there?", "🚪", 0), ("Sit down.", "🪑", 1),
        ("Shut the door.", "🚪", 1), ("Wash your hands.", "🧼", 1)])},
    "odd-even": {"title": "Odd or even?", "bins": [{"t": "Odd", "e": "1️⃣"}, {"t": "Even", "e": "2️⃣"}], "items": _items([
        ("1", "", 0), ("3", "", 0), ("5", "", 0), ("7", "", 0), ("9", "", 0), ("2", "", 1), ("4", "", 1), ("6", "", 1), ("8", "", 1), ("10", "", 1)])},
    "shapes-2d-3d": {"title": "Flat (2D) or solid (3D)?", "bins": [{"t": "2D (flat)", "e": "🔷"}, {"t": "3D (solid)", "e": "🧊"}], "items": _items([
        ("circle", "⚪", 0), ("square", "🟥", 0), ("triangle", "🔺", 0), ("rectangle", "▭", 0), ("cube", "🧊", 1), ("sphere", "⚽", 1),
        ("cone", "🍦", 1), ("cylinder", "🥫", 1)])},
    "high-low-sounds": {"title": "High or low sound?", "bins": [{"t": "High", "e": "🐦"}, {"t": "Low", "e": "🐘"}], "items": _items([
        ("bird tweeting", "🐦", 0), ("mouse squeak", "🐭", 0), ("whistle", "😗", 0), ("elephant", "🐘", 1), ("lion roar", "🦁", 1),
        ("big drum", "🥁", 1), ("thunder", "⛈️", 1)])},
    "loud-quiet": {"title": "Loud or quiet?", "bins": [{"t": "Loud", "e": "📢"}, {"t": "Quiet", "e": "🤫"}], "items": _items([
        ("fire engine", "🚒", 0), ("fireworks", "🎆", 0), ("thunder", "⛈️", 0), ("lion roar", "🦁", 0), ("whisper", "🤫", 1),
        ("sleeping baby", "👶", 1), ("falling feather", "🪶", 1), ("mouse", "🐭", 1)])},
    "fast-slow": {"title": "Fast or slow?", "bins": [{"t": "Fast", "e": "🐇"}, {"t": "Slow", "e": "🐢"}], "items": _items([
        ("cheetah", "🐆", 0), ("rocket", "🚀", 0), ("racing car", "🏎️", 0), ("rabbit", "🐇", 0), ("snail", "🐌", 1), ("tortoise", "🐢", 1),
        ("sloth", "🦥", 1), ("caterpillar", "🐛", 1)])},
    "healthy": {"title": "Good for my heart and body?", "bins": [{"t": "Healthy", "e": "💪"}, {"t": "Not so healthy", "e": "🛋️"}], "items": _items([
        ("running", "🏃", 0), ("dancing", "💃", 0), ("fruit", "🍎", 0), ("drinking water", "💧", 0), ("good sleep", "😴", 0),
        ("sweets all day", "🍭", 1), ("fizzy drinks", "🥤", 1), ("screens all day", "📱", 1)])},
    "wide-narrow-curled": {"title": "Wide, narrow or curled?", "bins": [{"t": "Wide", "e": "⭐"}, {"t": "Narrow", "e": "📏"}, {"t": "Curled", "e": "🥚"}], "items": _items([
        ("star jump", "⭐", 0), ("starfish", "🌟", 0), ("pencil", "✏️", 1), ("pin", "📍", 1), ("ball", "⚽", 2), ("hedgehog", "🦔", 2)])},
    "fiction-nonfiction": {"title": "Fiction or non-fiction?", "bins": [{"t": "Fiction (made up)", "e": "🧚"}, {"t": "Non-fiction (facts)", "e": "📘"}], "items": _items([
        ("a dragon story", "🐉", 0), ("a fairy tale", "🧚", 0), ("a talking cat story", "🐱", 0), ("how to look after a cat", "🐈", 1),
        ("a dinosaur fact book", "🦕", 1), ("a map", "🗺️", 1)])},
}

# Matching pairs: (left, right) with optional emoji
PAIRS = {
    "singular-plural": {"title": "One and many", "pairs": [("cat", "cats", "🐱"), ("dog", "dogs", "🐶"), ("box", "boxes", "📦"), ("bus", "buses", "🚌"),
                         ("apple", "apples", "🍎"), ("fox", "foxes", "🦊"), ("hat", "hats", "🎩"), ("dress", "dresses", "👗")]},
    "past-tense": {"title": "Now and in the past", "pairs": [("jump", "jumped", "🦘"), ("play", "played", "⚽"), ("walk", "walked", "🚶"), ("run", "ran", "🏃"),
                    ("eat", "ate", "😋"), ("swim", "swam", "🏊"), ("sing", "sang", "🎤"), ("go", "went", "➡️")]},
    "rhymes": {"title": "Rhyming pairs", "pairs": [("cat", "hat", "🐱"), ("dock", "clock", "🕰️"), ("peep", "sheep", "🐑"), ("duck", "truck", "🦆"),
               ("star", "car", "⭐"), ("bee", "tree", "🐝"), ("pot", "hot", "🍲"), ("zoom", "boom", "🚀"), ("splash", "crash", "💦"), ("mouse", "house", "🐭")]},
    "upper-lower": {"title": "Big and small letters", "pairs": [(c.upper(), c, "") for c in "abdeghmnqrty"]},
    "body-sense": {"title": "Senses", "pairs": [("eyes", "sight", "👀"), ("ears", "hearing", "👂"), ("nose", "smell", "👃"), ("tongue", "taste", "👅"), ("skin", "touch", "✋")]},
    "animal-babies": {"title": "Animal babies", "pairs": [("cat", "kitten", "🐱"), ("dog", "puppy", "🐶"), ("sheep", "lamb", "🐑"), ("duck", "duckling", "🦆"),
                       ("cow", "calf", "🐮"), ("frog", "tadpole", "🐸"), ("horse", "foal", "🐴")]},
    "animal-parts": {"title": "Animal body parts", "pairs": [("bird", "wings and a beak", "🐦"), ("fish", "fins and gills", "🐟"), ("cat", "fur and whiskers", "🐱"),
                      ("snake", "scales, no legs", "🐍"), ("elephant", "a trunk", "🐘"), ("frog", "long back legs", "🐸")]},
    "plant-parts": {"title": "Parts of a plant", "pairs": [("roots", "hold the plant in the soil", "🫚"), ("stem", "holds the plant up", "🌱"), ("leaves", "make food from sunlight", "🍃"),
                     ("flower", "makes seeds", "🌸"), ("trunk", "the thick stem of a tree", "🪵")]},
    "weather-symbols": {"title": "Weather words", "pairs": [("sunny", "☀️", "☀️"), ("rainy", "🌧️", "🌧️"), ("snowy", "❄️", "❄️"), ("windy", "💨", "💨"), ("cloudy", "☁️", "☁️"), ("stormy", "⛈️", "⛈️")]},
    "colour-mix": {"title": "Mixing colours", "pairs": [("red + yellow", "orange", "🟧"), ("blue + yellow", "green", "🟩"), ("red + blue", "purple", "🟪"), ("red + white", "pink", "🩷")]},
    "instruments": {"title": "Instruments", "pairs": [("drum", "bang it", "🥁"), ("guitar", "strum it", "🎸"), ("trumpet", "blow it", "🎺"), ("maracas", "shake them", "🪇"), ("piano", "press the keys", "🎹"), ("violin", "use a bow", "🎻")]},
    "keys": {"title": "Special keys", "pairs": [("spacebar", "makes a gap", "␣"), ("backspace", "deletes a letter", "⌫"), ("enter", "starts a new line", "↵"), ("shift", "makes a capital letter", "⇧"), ("caps lock", "ALL CAPITAL LETTERS", "🔠")]},
    "jobs-helpers": {"title": "People who help us", "pairs": [("doctor", "makes us better", "🧑‍⚕️"), ("firefighter", "puts out fires", "🧑‍🚒"), ("teacher", "helps us learn", "🧑‍🏫"),
                      ("police officer", "keeps us safe", "👮"), ("farmer", "grows our food", "🧑‍🌾"), ("chef", "cooks food", "🧑‍🍳")]},
    "bridge-types": {"title": "Bridges", "pairs": [("beam bridge", "a flat beam on pillars", "🌉"), ("arch bridge", "a curved arch underneath", "🌁"), ("suspension bridge", "hangs from cables", "🌉"), ("truss bridge", "strong triangles", "🔺")]},
}

# Things to put in order: (title, [steps]) — the order shown is the correct one.
ORDERS = {
    "billy-goats": ("Put the story in order", ["The three goats want to cross the bridge to eat grass 🐐", "The little goat trip-traps over and the troll lets him go 🌉",
                    "The middle goat crosses and the troll lets him go too 🐐", "The big goat knocks the troll into the river 💦", "The goats eat the green grass happily 🌿"]),
    "porridge-pot": ("Put the story in order", ["A kind old woman gives the girl a magic pot 🍲", "The girl says 'Cook, little pot, cook!' and it makes porridge 🥣",
                     "Mother cooks porridge but forgets the magic words 😟", "Porridge fills the house and the street 🏘️", "The girl comes home and says 'Stop, little pot, stop!' ✋"]),
    "three-pigs": ("Put the story in order", ["The three little pigs leave home 🐷", "One pig builds a house of straw, one of sticks, one of bricks 🧱",
                   "The wolf blows down the straw house and the stick house 💨", "The wolf cannot blow down the brick house 🏠", "The wolf falls down the chimney and runs away 🔥"]),
    "jack-beanstalk": ("Put the story in order", ["Jack swaps the cow for magic beans 🐮", "His mother throws the beans out of the window 🫘",
                       "A giant beanstalk grows up to the sky 🌱", "Jack climbs up and finds the giant's castle 🏰", "Jack climbs down and chops the beanstalk 🪓"]),
    "sandwich": ("Steps to make a sandwich", ["Wash your hands 🧼", "Take two slices of bread 🍞", "Spread butter on the bread 🧈",
                 "Put the filling on one slice 🥒", "Put the other slice on top 🥪", "Cut it and eat it! 😋"]),
    "story-parts": ("Parts of a story", ["Beginning 🌅", "Middle 🌄", "End 🌇"]),
    "recount": ("Words for telling what happened", ["First 1️⃣", "Next 2️⃣", "Then 3️⃣", "Finally 🏁"]),
    "school-day": ("A school day", ["Wake up ⏰", "Eat breakfast 🥣", "Go to school 🏫", "Eat lunch 🥪", "Go home 🏠", "Go to bed 🛏️"]),
    "days": ("Days of the week", ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]),
    "months": ("Months of the year", ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]),
    "seasons-order": ("The seasons in order", ["Spring 🌷", "Summer ☀️", "Autumn 🍂", "Winter ⛄"]),
    "plant-growth": ("How a plant grows", ["Seed 🌰", "Roots grow 🫚", "Shoot 🌱", "Leaves 🍃", "Flower 🌸"]),
    "bridge-make": ("Making a bridge", ["Look at real bridges 🌉", "Draw your idea ✏️", "Choose strong materials 🧱", "Build the bridge 🛠️", "Test it with weights ⚖️"]),
    "windmill-make": ("Making a windmill", ["Design the sails ✏️", "Cut out the sails ✂️", "Fix the sails to the axle 🔩", "Put it on the tower 🏗️", "Blow and watch it spin 🌬️"]),
    "puppet-make": ("Making a hand puppet", ["Draw your puppet idea ✏️", "Pin the template on the fabric 📌", "Cut out two pieces ✂️", "Sew the pieces together 🪡", "Add eyes and decorations 👀"]),
    "warm-up": ("Getting ready to exercise", ["Walk gently 🚶", "Jog slowly 🏃", "Stretch your arms and legs 🤸", "Play the game ⚽", "Cool down and breathe 🫁"]),
    "program": ("A program for the robot", ["Start 🟢", "Move forward ⬆️", "Turn right ➡️", "Move forward ⬆️", "Stop 🔴"]),
    "painting-steps": ("Painting a picture", ["Put on an apron 👕", "Choose your colours 🎨", "Dip the brush in paint 🖌️", "Paint your picture 🖼️", "Wash the brush 💧"]),
}

# Movement challenges for PE lessons (emoji, name, what to do, seconds or count)
MOVES = {
    "run": [("🏃", "Run on the spot", "Pump your arms and lift your knees!", 20), ("🐆", "Cheetah sprint", "Run as fast as you can on the spot!", 10),
            ("🐢", "Tortoise walk", "Now move very, very slowly.", 15), ("🚦", "Traffic lights", "Green: run. Amber: jog. Red: freeze!", 20)],
    "jump": [("🦘", "Kangaroo jumps", "Jump with two feet together.", 10), ("🐸", "Frog leaps", "Crouch down low and leap up high!", 8),
             ("⭐", "Star jumps", "Arms and legs out wide like a star.", 10), ("🐇", "Bunny hops", "Hop on one foot, then the other.", 10)],
    "skip": [("🤸", "Skipping", "Skip around the room.", 20), ("🐇", "Hopping", "Hop on your left foot, then your right.", 10), ("🐎", "Gallop", "Gallop like a horse!", 15)],
    "heart": [("💓", "Feel your heartbeat", "Put your hand on your chest. Can you feel it?", 10), ("🏃", "Run on the spot", "Fast feet!", 30),
              ("💓", "Feel it again", "Is your heart beating faster now?", 10), ("🫁", "Big breaths", "Breathe in slowly… and out.", 15)],
    "dance": [("💃", "Freeze dance", "Dance, then freeze like a statue!", 20), ("🐘", "Elephant walk", "Big heavy steps, swing your trunk.", 15),
              ("🦋", "Butterfly", "Flutter lightly on tiptoes.", 15), ("🦸", "Superhero pose", "Hold your strongest superhero pose!", 8), ("🌀", "Spin", "Turn around slowly, then stop.", 8)],
    "ball": [("⛹️", "Pretend dribble", "Bounce an imaginary ball with one hand.", 15), ("⚽", "Toe taps", "Tap your toes on a ball (or a cushion).", 20),
             ("🤾", "Throw and catch", "Throw a soft ball up and catch it.", 20), ("🎳", "Roll it", "Roll a ball to a target and stop it.", 20)],
    "gym": [("⬆️", "Make a high shape", "Stretch up as tall as you can.", 8), ("⬇️", "Make a low shape", "Get down low to the floor.", 8),
            ("⭐", "Wide shape", "Make yourself as wide as you can.", 8), ("📏", "Narrow shape", "Be as thin as a pencil.", 8),
            ("🥚", "Curled shape", "Curl up into a small ball.", 8), ("🧘", "Balance", "Stand on one foot and count to five.", 10)],
    "team": [("🧑‍🤝‍🧑", "Mirror me", "Copy your partner's moves.", 20), ("🤝", "Take turns", "Take turns to choose a move.", 20),
             ("🗣️", "Clear talking", "Tell your partner where to go: forward, back, left, right.", 30)],
    "target": [("🎯", "Aim at a target", "Throw a soft ball or sock into a basket.", 30), ("⭐", "Hit the star", "Roll a ball to touch a star on the floor.", 30), ("⚽", "Kick to the zone", "Kick gently into the zone.", 30)],
    "travel": [("🚌", "Bus journey", "Travel and stop at every bus stop!", 20), ("🚂", "Train", "Chug like a train, round the corners.", 20),
               ("🚶", "Zigzag path", "Walk a zigzag path.", 15), ("🚀", "Fast and slow", "Zoom fast like a rocket, then slow like a snail.", 20)],
    "bat": [("🏓", "Balance the ball", "Balance a ball on a bat or plate.", 20), ("🏏", "Push the ball", "Push the ball gently along the floor.", 20), ("🎯", "Strike to a target", "Hit the ball towards a target.", 20)],
    "animals": [("🐘", "Elephant", "Stomp with big heavy steps.", 10), ("🐍", "Snake", "Slither along the floor.", 10), ("🦒", "Giraffe", "Walk on tiptoes and stretch tall.", 10),
                ("🐒", "Monkey", "Swing your arms and jump.", 10), ("🐧", "Penguin", "Waddle with your arms by your sides.", 10)],
}

# English word banks for the sentence builder game
SENTENCES = [
    "The cat sat on the mat.", "I can see a big red bus.", "The dog ran to the park.", "We like to play in the sun.",
    "The bird is in the tree.", "My mum has a blue hat.", "The fish can swim fast.", "I am happy today.",
    "The duck went to the pond.", "Sam and I play ball.",
]
