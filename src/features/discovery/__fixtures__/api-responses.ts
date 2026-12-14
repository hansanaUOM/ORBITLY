/*
 * Fixtures copied from real API responses (T20). Do not "tidy" them: they document the real shapes.
 *
 * - Spaceflight News API v4: `GET https://api.spaceflightnewsapi.net/v4/articles/?limit=2`, captured
 *   2026-12-14.
 * - NASA APOD, current format: `GET https://science.nasa.gov/wp-json/wp/v2/apod-basic/` (the feed that
 *   api.nasa.gov/planetary/apod has passed through since 2026-09-10), captured 2026-12-14. Only the
 *   large `basic_html` document is omitted. In this raw feed `url` equals `permalink` (a web page) and
 *   `hdurl` is the image (for videos, a still frame). The api.nasa.gov pass-through additionally sets
 *   `url = hdurl` (nasa/apod-api commit 9f9e4f5, 2026-09-14).
 * - NASA APOD, legacy format (before 2026-09-10): the `count=` example response in the nasa/apod-api
 *   README (commit 5f240b3). `url` is the standard image, `hdurl` the high-resolution one, `copyright`
 *   plain text.
 */

/** Spaceflight News `/articles/` page with 2 real articles. */
export const newsArticlesPage = {
  "count": 37422,
  "next": "https://api.spaceflightnewsapi.net/v4/articles/?limit=2&offset=2",
  "previous": null,
  "results": [
    {
      "id": 41423,
      "title": "What’s Happening in Space Policy December 13-19, 2026",
      "authors": [
        {
          "name": "Marcia Smith",
          "socials": null
        }
      ],
      "url": "https://spacepolicyonline.com/news/whats-happening-in-space-policy-december-13-19-2026/",
      "image_url": "https://spacepolicyonline.com/wp-content/uploads/2025/11/Mike-Johnson-official-photo-200x300.jpg",
      "news_site": "SpacePolicyOnline.com",
      "summary": "Here is SpacePolicyOnline.com’s list of space policy events for the week of December 13-19, 2026 and any insight we can offer about them. The House and Senate are in session […]",
      "published_at": "2026-12-13T17:08:30Z",
      "updated_at": "2026-12-13T17:20:18.773837Z",
      "featured": false,
      "launches": [],
      "events": []
    },
    {
      "id": 41422,
      "title": "Kazakhstan Joins Artemis Accords as NASA Reaches Record Signing Year",
      "authors": [
        {
          "name": "NASA",
          "socials": null
        }
      ],
      "url": "https://www.nasa.gov/news-release/kazakhstan-joins-artemis-accords-as-nasa-reaches-record-signing-year/",
      "image_url": "https://www.nasa.gov/wp-content/uploads/2026/12/nhq202612130004-14b767.jpg",
      "news_site": "NASA",
      "summary": "The Republic of Kazakhstan became the 79th signatory to the Artemis Accords Sunday, expanding the coalition of like-minded nations working alongside the United States to advance safe and transparent space exploration. This signature brought the number of countries joining the Artemis Accords in 2026 to a record 20, the most in a single year.  Kazakhstan […]",
      "published_at": "2026-12-13T16:59:26Z",
      "updated_at": "2026-12-13T17:00:23.252085Z",
      "featured": false,
      "launches": [],
      "events": []
    }
  ]
};

/** APOD image entry, current format (raw science.nasa.gov feed). */
export const apodImageCurrent = {
  "date": "2026-12-13",
  "post_id": 1537406,
  "title": "Geminid Meteors over MAGIC Telescopes",
  "permalink": "https://science.nasa.gov/image-article/apod-2026-december-13-geminid-meteors-over-magic-telescopes/",
  "media_type": "image",
  "explanation": "<strong>Explanation:</strong> What's crashing into Earth's atmosphere? Last December it was <a href=\"https://science.nasa.gov/ems/12_gammarays/\">gamma rays</a> from across the <a href=\"https://science.nasa.gov/image-article/apod-2025-november-23-the-observable-universe/\">universe</a> and asteroid dust from across our <a href=\"https://science.nasa.gov/solar-system/solar-system-facts/\">Solar System</a>. The <a href=\"https://lasp.colorado.edu/sdc/studying-dust/\">dust grains</a> originated from asteroid <a href=\"https://en.wikipedia.org/wiki/3200_Phaethon\">3200 Phaethon</a>, which produced last year's remarkably active <a href=\"https://science.nasa.gov/solar-system/meteors-meteorites/geminids/\">Geminid meteor shower</a>. This week, this year's <a href=\"https://science.nasa.gov/solar-system/meteors-meteorites/geminids/\">Geminids</a> should also be quite active. The <a href=\"https://www.instagram.com/p/DUJhiGZCCeF/\">featured composite wide-angle image</a> collected meteors from thousands of exposures over five mid-December nights last year. The <a href=\"https://science.nasa.gov/apod/?date=250816\">flashing meteor streak</a>s can be traced back to the shower's sky <a href=\"https://en.wikipedia.org/wiki/Radiant_(meteor_shower)\">radiant</a> in the <a href=\"https://noirlab.edu/public/education/constellations/gemini/\">constellation Gemini</a>. Also visible are the central band of our <a href=\"https://svs.gsfc.nasa.gov/14935/\">Milky Way Galaxy</a> and <a href=\"https://science.nasa.gov/image-article/apod-2026-january-27-orions-treasures-over-snowy-mountains/\">iconic nebulas</a> in the adjacent <a href=\"https://en.wikipedia.org/wiki/Orion_(constellation)\">constellation</a> Orion. <a href=\"https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSoNHWjfXkdGEqDiWmf71S1l1mf527BgTuiW0zeeNwNyoi60H7k5OfF2i4&amp;s=10\">Conversely</a>, traveling at the <a href=\"https://www.grc.nasa.gov/www/k-12/Numbers/Math/Mathematical_Thinking/how_fast_is_the_speed.htm\">speed of light</a>, cosmic gamma rays impacting <a href=\"https://spaceplace.nasa.gov/atmosphere/\">Earth's atmosphere</a> generated showers too, but <a href=\"https://science.nasa.gov/image-article/apod-2006-august-14-cosmic-rays/\">showers</a> of high-energy particles. Like with meteors, these even briefer flashes of light can also be traced back to the direction of the initial incoming gamma ray. Tracking these faster flashes are the foreground dishes of the <a href=\"https://lst.iac.es/info/about\">LST</a>-1 and <a href=\"https://en.wikipedia.org/wiki/MAGIC_(telescope)#/media/File:MAGIC_Telescope_-_La_Palma.JPG\">MAGIC telescope</a>s, Earth-based gamma-ray observatories on the <a href=\"https://youtu.be/BMeXCRqqaxo\">Canary Island of La Palma</a>, <a href=\"https://en.wikipedia.org/wiki/Spain\">Spain</a>.<br><br><strong>Tomorrow's picture: </strong><a href=\"https://apod.com/fap/ap261214.html\">wings beyond wings</a>",
  "credit": "<a href=\"https://www.instagram.com/krakow_astrophotography/\">Marcin Rosadziński</a>",
  "copyright": "<a href=\"https://www.instagram.com/krakow_astrophotography/\">Marcin Rosadziński</a>",
  "alt": "A starry sky filled with meteors is seen above a  foreground that includes three telescopes. The band of the  Milky Way Galaxy curves overhead.",
  "url": "https://science.nasa.gov/image-article/apod-2026-december-13-geminid-meteors-over-magic-telescopes/",
  "hdurl": "https://assets.science.nasa.gov/content/dam/science/cds/apod/apod/2026/december/GeminidsMagic2_Rosadzinski_6000.jpg",
  "basic_html_url": "https://science.nasa.gov/wp-json/wp/v2/apod-basic/261213/html"
};

/** APOD video entry, current format: `hdurl` is a still frame, `url`/`permalink` the page. */
export const apodVideoCurrent = {
  "date": "2026-12-06",
  "post_id": 1532292,
  "title": "Parker: Sounds of the Solar Wind",
  "permalink": "https://science.nasa.gov/image-article/apod-2026-december-6-parker-sounds-of-the-solar-wind/",
  "media_type": "video",
  "explanation": "<strong>Explanation:</strong> What does the solar wind sound like? A <a href=\"https://solarscience.msfc.nasa.gov/SolarWind.shtml\">wind</a> of fast moving particles blows out from <a href=\"https://science.nasa.gov/sun/\">our Sun</a>, and although <a href=\"https://www.sciencealert.com/sound-can-travel-through-space-after-all-but-we-can-t-hear-it\">space transmits sound poorly</a>, particle impact and variable-field data from NASA's near-Sun <a href=\"http://parkersolarprobe.jhuapl.edu/\">Parker Solar Probe</a> is being translated into <a href=\"https://science.nasa.gov/image-article/apod-2019-july-10-4000-exoplanets/\">sound</a>. The disarming audio track of the featured video recounts several of <a href=\"https://www.jhuapl.edu/FeatureStory/200114\">these reverberations</a>, including spooky-sounding <a href=\"https://en.wikipedia.org/wiki/Plasma_oscillation\">plasma oscillations</a> (<a href=\"https://www.jhuapl.edu/Content/images/featurestory/20200114/psp_langmuir_waves.mp3\">heard first</a>), hurricane-sounding <a href=\"https://en.wikipedia.org/wiki/Whistler_(radio)\">whistler mode waves</a> (<a href=\"https://www.jhuapl.edu/Content/images/featurestory/20200114/psp_whistler_mode_waves_1.mp3\">heard next</a>), and hard-to-describe dispersive chirping waves (<a href=\"https://www.jhuapl.edu/Content/images/featurestory/20200114/psp_dispersive_chirping_waves_2.mp3\">heard last</a>). Also impressive is the video's time-lapse visual track which shows <a href=\"https://science.nasa.gov/image-article/apod-2019-december-9-looking-sideways-from-the-parker-solar-probe/\">Parker's view</a> to the side of its sun shield, and where the planets <a href=\"https://science.nasa.gov/image-article/apod-2019-october-12-interplanetary-earth/\">Earth</a>, <a href=\"https://science.nasa.gov/image-article/apod-2019-february-5-perijove-16-passing-jupiter/\">Jupiter</a>, <a href=\"https://science.nasa.gov/image-article/apod-2017-july-23-mercury-as-revealed-by-messenger/\">Mercury</a> and <a href=\"https://science.nasa.gov/venus/\">Venus</a> appear in succession, interspersed with bursts of powerful <a href=\"https://en.wikipedia.org/wiki/Cosmic_ray\">cosmic ray</a>s impacting the imager. The nature of the solar wind near Mercury is <a href=\"https://media.istockphoto.com/id/509119713/photo/weimaraner-with-head-cocked.jpg\">surprisingly different</a> from near the Earth, and <a href=\"https://www.jhuapl.edu/FeatureStory/200114\">much study</a> is underway to better understand the differences.<br><br><strong>Tomorrow's picture: </strong>Andromeda Deep",
  "credit": "<a href=\"https://www.nasa.gov/\">NASA</a>, <a href=\"https://www.jhuapl.edu/\">JHUAPL</a>, <a href=\"https://www.nrl.navy.mil/\">Naval Research Lab</a>, <a href=\"https://science.nasa.gov/mission/parker-solar-probe/\">Parker Solar Probe</a>; <em>Processing: </em><a href=\"https://vimeo.com/user2675224\">Avi Solomon</a>",
  "copyright": "<a href=\"https://www.nasa.gov/\">NASA</a>, <a href=\"https://www.jhuapl.edu/\">JHUAPL</a>, <a href=\"https://www.nrl.navy.mil/\">Naval Research Lab</a>, <a href=\"https://science.nasa.gov/mission/parker-solar-probe/\">Parker Solar Probe</a>; <em>Processing: </em><a href=\"https://vimeo.com/user2675224\">Avi Solomon</a>",
  "alt": "A video of the solar wind taken by the Parker Solar Probe.",
  "url": "https://science.nasa.gov/image-article/apod-2026-december-6-parker-sounds-of-the-solar-wind/",
  "hdurl": "https://assets.science.nasa.gov/content/dam/science/cds/apod/apod/2026/december/SolarWindSounds_Parker_first_frame.jpg",
  "basic_html_url": "https://science.nasa.gov/wp-json/wp/v2/apod-basic/261206/html"
};

/** APOD `count=` response, legacy format (README example). */
export const apodLegacyCount = [
  {
    "copyright": "Panther Observatory",
    "date": "2006-04-15",
    "explanation": "In this stunning cosmic vista, galaxy M81 is on the left surrounded by blue spiral arms.  On the right marked by massive gas and dust clouds, is M82.  These two mammoth galaxies have been locked in gravitational combat for the past billion years.   The gravity from each galaxy dramatically affects the other during each hundred million-year pass.  Last go-round, M82's gravity likely raised density waves rippling around M81, resulting in the richness of M81's spiral arms.  But M81 left M82 with violent star forming regions and colliding gas clouds so energetic the galaxy glows in X-rays.  In a few billion years only one galaxy will remain.",
    "hdurl": "https://apod.nasa.gov/apod/image/0604/M81_M82_schedler_c80.jpg",
    "media_type": "image",
    "service_version": "v1",
    "title": "Galaxy Wars: M81 versus M82",
    "url": "https://apod.nasa.gov/apod/image/0604/M81_M82_schedler_c25.jpg"
  },
  {
    "date": "2013-07-22",
    "explanation": "You are here.  Everyone you've ever known is here. Every human who has ever lived -- is here. Pictured above is the Earth-Moon system as captured by the Cassini mission orbiting Saturn in the outer Solar System. Earth is the brighter and bluer of the two spots near the center, while the Moon is visible to its lower right. Images of Earth from Saturn were taken on Friday. Quickly released unprocessed images were released Saturday showing several streaks that are not stars but rather cosmic rays that struck the digital camera while it was taking the image.  The above processed image was released earlier today.  At nearly the same time, many humans on Earth were snapping their own pictures of Saturn.   Note: Today's APOD has been updated.",
    "hdurl": "https://apod.nasa.gov/apod/image/1307/earthmoon2_cassini_946.jpg",
    "media_type": "image",
    "service_version": "v1",
    "title": "Earth and Moon from Saturn",
    "url": "https://apod.nasa.gov/apod/image/1307/earthmoon2_cassini_960.jpg"
  },
  {
    "copyright": "Joe Orman",
    "date": "2000-04-06",
    "explanation": "Rising before the Sun on February 2nd, astrophotographer Joe Orman anticipated this apparition of the bright morning star Venus near a lovely crescent Moon above a neighbor's house in suburban Phoenix, Arizona, USA. Fortunately, the alignment of bright planets and the Moon is one of the most inspiring sights in the night sky and one that is often easy to enjoy and share without any special equipment. Take tonight, for example. Those blessed with clear skies can simply step outside near sunset and view a young crescent Moon very near three bright planets in the west Jupiter, Mars, and Saturn. Jupiter will be the unmistakable brightest star near the Moon with a reddish Mars just to Jupiter's north and pale yellow Saturn directly above. Of course, these sky shows create an evocative picture but the planets and Moon just appear to be near each other -- they are actually only approximately lined up and lie in widely separated orbits. Unfortunately, next month's highly publicized alignment of planets on May 5th will be lost from view in the Sun's glare but such planetary alignments occur repeatedly and pose no danger to planet Earth.",
    "hdurl": "https://apod.nasa.gov/apod/image/0004/vm_orman_big.jpg",
    "media_type": "image",
    "service_version": "v1",
    "title": "Venus, Moon, and Neighbors",
    "url": "https://apod.nasa.gov/apod/image/0004/vm_orman.jpg"
  },
  {
    "date": "2014-07-12",
    "explanation": "A new star, likely the brightest supernova in recorded human history, lit up planet Earth's sky in the year 1006 AD. The expanding debris cloud from the stellar explosion, found in the southerly constellation of Lupus, still puts on a cosmic light show across the electromagnetic spectrum. In fact, this composite view includes X-ray data in blue from the Chandra Observatory, optical data in yellowish hues, and radio image data in red. Now known as the SN 1006 supernova remnant, the debris cloud appears to be about 60 light-years across and is understood to represent the remains of a white dwarf star. Part of a binary star system, the compact white dwarf gradually captured material from its companion star. The buildup in mass finally triggered a thermonuclear explosion that destroyed the dwarf star. Because the distance to the supernova remnant is about 7,000 light-years, that explosion actually happened 7,000 years before the light reached Earth in 1006. Shockwaves in the remnant accelerate particles to extreme energies and are thought to be a source of the mysterious cosmic rays.",
    "hdurl": "https://apod.nasa.gov/apod/image/1407/sn1006c.jpg",
    "media_type": "image",
    "service_version": "v1",
    "title": "SN 1006 Supernova Remnant",
    "url": "https://apod.nasa.gov/apod/image/1407/sn1006c_c800.jpg"
  },
  {
    "date": "1997-01-21",
    "explanation": "In Jules Verne's science fiction classic A Journey to the Center of the Earth, Professor Hardwigg and his fellow explorers encounter many strange and exciting wonders. What wonders lie at the center of our Galaxy? Astronomers now know of some of the bizarre objects which exist there, like vast dust clouds,\r bright young stars, swirling rings of gas, and possibly even a large black hole. Much of the Galactic center region is shielded from our view in visible light by the intervening dust and gas. But it can be explored using other forms of electromagnetic radiation, like radio, infrared, X-rays, and gamma rays. This beautiful high resolution image of the Galactic center region in infrared light was made by the SPIRIT III telescope onboard the Midcourse Space Experiment. The center itself appears as a bright spot near the middle of the roughly 1x3 degree field of view, the plane of the Galaxy is vertical, and the north galactic pole is towards the right. The picture is in false color - starlight appears blue while dust is greenish grey, tending to red in the cooler areas.",
    "hdurl": "https://apod.nasa.gov/apod/image/9701/galcen_msx_big.gif",
    "media_type": "image",
    "service_version": "v1",
    "title": "Journey to the Center of the Galaxy \r\nCredit:",
    "url": "https://apod.nasa.gov/apod/image/9701/galcen_msx.jpg"
  }
];

