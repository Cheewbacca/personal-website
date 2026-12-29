# Крок 2. Над Хотом — обраний напрям B

> `CONTENT.md` і `docs/design/preview/` зберігаються лише локально, тому посилання на них на GitHub не відкриваються.

Іван обрав B і попросив повертати корабель у трьох вимірах під час прокручування. [Український прототип](http://127.0.0.1:4174/hero.html?direction=module&lang=uk) та [англійський прототип](http://127.0.0.1:4174/hero.html?direction=module&lang=en) використовують 3D-модель. A залишено для порівняння. 21 грудня Іван підтвердив завершення кроку 2 і передав B для інтеграції із заставкою в браузері.

[Відкрити огляд](preview/index.html) · [Локальний сервер](http://127.0.0.1:4174/) · [Відео польоту B, 12 с](preview/scroll.mp4) · [Кадри українською](preview/review-uk.png) · [Кадри англійською](preview/review-en.png)

Інтегрований прототип B із заставкою та актуальну команду запуску описано у [звіті кроку 3](step-3.md).

| Прототип | English | Українська |
| --- | --- | --- |
| A · Орбіта Татуїна | [Відкрити A](http://127.0.0.1:4174/hero.html?direction=horizon&lang=en) | [Відкрити A](http://127.0.0.1:4174/hero.html?direction=horizon&lang=uk) |
| B · Над Хотом | [Відкрити B](http://127.0.0.1:4174/hero.html?direction=module&lang=en) | [Відкрити B](http://127.0.0.1:4174/hero.html?direction=module&lang=uk) |

Порівняння також працює з локального файлу `preview/index.html`. Сервер для цих прототипів запускається з кореня проєкту командою `python -m http.server 4174 --bind 127.0.0.1 --directory docs/design/preview`. Для заставки використовується окремий порт 4173.

## Як відрізняються композиції

**A · Орбіта Татуїна.** Велике біле ім’я у два рядки й роль розташовані ліворуч. Праворуч корабель пролітає над освітленою частиною пустельного світу. На телефоні планета опускається під кнопку. Для технічного найму цей варіант дає чітку вертикаль від імені до контакту. Корабель займає достатньо місця, щоб роздивитися обшивку та двигуни.

**B · Над Хотом.** Ім’я в жовтому контурі нагадує кінематографічні титри. Під ним по центру розташовані роль, короткий опис і кнопка. Крижана дуга окреслює нижній край кадру. Зоряне поле оточує текст з обох боків, а корабель у першому кадрі менший. Під час прокручування на тлі горизонту видно, як корабель розвертається кормою до глядача.

В обох варіантах використано ті самі публічні формулювання з [CONTENT.md](../../CONTENT.md). Англійська відкривається за замовчуванням. Перемикач зберігає напрям. Основна дія відкриває секцію контактів із вибором email або LinkedIn.

## Референси

- На головній Star Wars чорна основа, великі білі написи та жовта залита кнопка відділяють дію від зображення. Жовтий контур кінозаголовка підказав оформлення імені у B. [StarWars.com](https://www.starwars.com/)
- Світлий пісок, бурштинові пилові вихори та охриста палітра у A передають пустельний характер Татуїна. Для B обрано білі снігові хребти й холодний край атмосфери Хота. Це авторські зображення за мотивами світів зі Star Wars. [Tatooine](https://www.starwars.com/databank/tatooine) · [Hoth](https://www.starwars.com/databank/hoth)
- У Dot Creative під час початкової прокрутки велика куля змінює масштаб і освітлення, поки заголовок ще в кадрі. Потім сторінка відкриває проєкти. У прототипах корабель спочатку віддаляється над планетою, далі веде погляд до кожного наступного блоку. [Dot Creative](https://dotcreative.hu/)
- Із розкадровок Studio Breeder використано принцип зміни масштабу між поверхнею, планетою та кораблем. У прикладі NASA звернули увагу на поєднання дрібних точок і великої дуги. Подання профілю в Arc Institute підказало близьке розміщення ролі й опису роботи. [The Expanse](https://breeder.studio/the-expanse-opening-titles/) · [Webb’s First Deep Field](https://science.nasa.gov/asset/webb/webbs-first-deep-field-nircam-image/) · [Arc Institute](https://arcinstitute.org/)

## Рух і перехід із заставки

Перший екран працює самостійно. Пропозиція до фіналу [живої заставки](http://localhost:4175/intro) — зберегти позиції білих зір після згасання кабіни. Перші точки статичного поля використовують те саме початкове число 62 й розподіл координат. У A планета проявляється праворуч. У B нижній край оглядового вікна можна сумістити зі світлою дугою Хота. Заставка розробляється окремо. [Дослідження](../research/hyperdrive-loader.md) · [Кадр стрибка у Three.js](http://localhost:4175/three?t=1.71)

Перші 26% висоти екрана прокручування утримують композицію на дисплеях заввишки від 620 px. Корабель віддаляється, а планета наближається. Потім той самий корабель проходить дугами між «Про мене», проєктами, досвідом і контактами. Зорі зміщуються з різною швидкістю. Прокручування вгору повертає попередні кадри. Для зменшеного руху діє статичний режим без фіксації екрана. [Кадри руху](preview/flight.png)

У B [модель корабля](preview/courier.js) побудовано з об’ємних деталей у WebGL. Поворот, нахил, крен, масштаб і позиція залежать від [траєкторії прокручування](preview/orbit.js). У «Про мене» видно борт і кабіну, у «Вибраних проєктах» — палубу, у «Досвіді» — днище й двигуни. На підльоті до контактів корабель віддаляється. Для плавності повороти коліщатка згладжуються, а великі переходи за посиланнями відразу встановлюють потрібний ракурс.

У A збережено початковий двовимірний корабель. У B це резервне зображення на випадок відсутності або втрати WebGL. Після відновлення контексту модель повертається в актуальне положення. У режимі зменшеного руху видно початковий ракурс без поворотів. Нижні секції дають змогу оцінити траєкторію на реальному тексті. Остаточна верстка й перевірка на фізичних пристроях належать до наступних кроків.

## Перевірка

У Microsoft Edge перевірено 20 поєднань двох напрямів, двох мов і п’яти розмірів — 1440 × 900, 1024 × 768, 768 × 900, 390 × 844 і 320 × 640. Ім’я, роль, перемикач і CTA видно до прокрутки. Горизонтального переповнення в цих кадрах немає. На 390 × 844 нижній край кнопки розташований на 486 px у A та 463 px у B. Це оцінка видимості першого кадру. Час розпізнавання ролі людьми окремо не вимірювали.

На ширинах 1440 і 390 px перевірено переміщення корабля, режим зменшеного руху та розгортання кейсу. На 390 px перевірено клавіатурний фокус, перехід до контактів і зміну мови. У вбудованому браузері переглянуто політ 3D-моделі. В Edge на 1280 × 800 кадри B в одній точці під час прокручування вниз і вгору збіглися піксель у піксель. Перевірено втрату й відновлення контексту WebGL та фіксацію ракурсу зі зменшеним рухом.

Контраст першого кадру перевірено за найсвітлішими пікселями фону в прямокутниках текстових блоків. Для контуру B використано колір обведення. Найменший контраст серед 20 кадрів становив 9,09:1 для навігації, 7,67:1 для імені, 10,37:1 для ролі й 7,49:1 для абзацу. Контраст напису на жовтій кнопці становить 15,38:1. [WCAG 2.2 Contrast Minimum](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html)

## Графіка та шрифт

[Резервне зображення корабля](preview/courier.webp), [пустельну планету](preview/dunes.webp) й [крижаний горизонт](preview/ice.webp) створено вбудованим ImageGen. У контактах використано [світанок із попереднього прототипу](preview/horizon.webp). Для заголовків підключено локальний Oswald 700 з латинськими та кириличними символами. [Ліцензія Oswald](preview/oswald/LICENSE)

<details>
<summary>Запити для нових зображень</summary>

**A**

Create a photoreal cinematic outer-space VFX plate, a square 1:1 composition. One huge perfectly round remote desert planet like Tatooine of Star Wars seen from far orbit against PURE PITCH BLACK, borderless black space. Center the entire globe, diameter 89% of frame width, allow a slim black margin all around. No stars, no other objects. Authentic weathered sci-fi movie matte painting. Sunlit upper left hemisphere has awe inspiring detail visible from space: ochre and pale cream shifting sand, rust ridgelines, salt pans, crescent dunes, a swirling dust storm seen at continental scale, thin streaks of high white cloud. The lower right 47 percent of the sphere is in almost full black shadow, strong crescent chiaroscuro and thin golden atmospheric rim. Not Mars, no manmade lights. Tactile photographic 1970s space opera realism. No text, spacecraft, lens flare, nebula, rings, sun or illustration.

**B**

Cinematic sci-fi movie establishing shot from orbit above an icy planet inspired by Hoth from Star Wars. Widescreen 2:1 composition. Symmetrical centered huge curved horizon, peak of arc at x50%, y32%, curving downwards to left and right edges. Top third is pure deep jet black featureless space with NO stars. A very thin intense icy blue atmosphere traces the rim. A single low white sun just eclipsed by the planet slightly right of center, cold pale blue glints. Vast swirls of dazzling white ice, striking surface of snowy glacier-covered mountain ranges and swirling cloud banks in low raking light, as seen from space. The near foreground falls rapidly into pitch black shadow along bottom edge, natural vignetting. Realistic restrained blue-white color palette, high detail, cinematic practical effects, immersive monumental scale. No text, no graphic overlays, no nebula, no spacecraft, no borders, no moons.

**Корабель**

Create a photorealistic original 1970s space opera practical-effects miniature of a charismatic old smuggler's light freighter on a fully TRANSPARENT background for a web design. Wide landscape canvas, 2:1. One single craft floating, photographed from above and behind, nose to the UPPER RIGHT, massive stern to the LOWER LEFT facing the viewer. Elegant, chunky, fast and low. Rounded delta body with a single elongated blunt wedge nose and broad curved aft flanks, slight asymmetry with a slender outboard engine nacelle on one side, central dark inset cockpit canopy, a shallow raised central tower, ivory ceramic plates, intricate graphite greeble panel trenches, dark vents, some aged burnt-red markings, tactile weathering and scratches. Two LONG CURVED SEGMENTED PALE BLUE luminous strip engines wrapping the stern, visibly brilliant with a restrained cyan fringe, no exhaust trails. Grazing cool white key light from upper left reads the sculpted hull clearly, dramatic deep shadow. Strong readable silhouettes. Fill width of image with 5% transparent padding. No logos, text, stars, environment, no antenna dish, no twin-pronged nose, no franchise replica. Entire silhouette visible, widescreen.

</details>

## Figma Design

На момент передачі дизайну в документації ще не було посилання на Figma. Для створення редагованих фреймів потрібні авторизований Figma MCP із підтримкою **Write to canvas** і приватний файл Figma Design з правом **Can edit** для підключеного облікового запису. Можна використати наданий Іваном файл або чернетку, доступну на запис. [Підключення Codex](https://developers.figma.com/docs/figma-mcp-server/remote-server-installation/#codex) · [Права й вимоги Write to canvas](https://developers.figma.com/docs/figma-mcp-server/write-to-canvas/)

Після підключення підготувати чотири редаговані фрейми B (Desktop EN, Desktop UK, Mobile EN, Mobile UK). Використати названі структури Header, Navigation, Language switcher, Hero content та Artwork. Застосувати Auto Layout для блоків навігації й контенту, спільні стилі кольорів і тексту та компоненти для навігації, перемикача й CTA. Винести початковий ракурс корабля на окремий шар і додати примітку про перехід із заставки та посилання на інтерактивний прототип. Перевірити перенесення обох мов і незалежний статичний екран у Figma, після чого записати посилання на файл та вибраний фрейм.
