const menu = {
  plan: new Map([["food", "Вкусно поесть"], ["activities", "Попробовать что-то новое"]]),
  activities: new Map([
    ["clay", "Пластилиновое свидание"],
    ["kart", "Картинг"],
    ["billiards", "Бильярд"],
    ["bowling", "Боулинг"],
    ["pottery", "Гончарная мастерская"],
    ["theatre", "Театр"],
    ["cinema", "Кино"],
    ["snowman", "Слепить снеговика"],
    ["rink", "Каток"],
    ["dark", "Третя після опівночі"],
    ["jellyfish", "Музей медуз"],
    ["science", "Экспериментариум"],
    ["pinchuk", "PinchukArtCentre"],
    ["m17", "Выставка в M17"]
  ]),
  food: new Map(["Бургеры", "Горячие собачки", "Корейская еда", "Паста",
    "Пицца", "Салат", "Стейк", "Суши", "Рамен", "Грузинская кухня", "Piggy Cafe", "Удиви меня"].map(name => [name, name]))
};

if (typeof module !== "undefined") module.exports = menu;
