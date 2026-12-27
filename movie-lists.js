// Media recommendation lists, one per person (movies, shows, manga or reading).
// The key (e.g. "test") is what goes in the link: movie-list.html?for=test
// Each entry needs a title, a type ("movie", "tv", "comic" for manga, webtoons
// and comics, or "reading" for books and novels) and tags: a few words such as
// "K-drama", "Anime", "Webtoon", "Horror", "Romance". The list page shows the
// type and the tags in a row under the entry, like the tags on the Projects
// page's cards. Add a Hinglish line in hinglish.js for any new tag word.
// rating and comment are optional (leave rating out
// rather than make one up). note is optional too and may contain HTML (e.g. a link).
// After a change, bump ?v= where this file is loaded (media.html, movie-list.html,
// movie-tracker.html), or browsers keep showing their old copy for up to 10 minutes.

const MOVIE_LISTS = {
  test: {
    name: "Test",
    note: 'Sample list for this prototype. The titles are the top 25 of <a href="https://letterboxd.com/fcbarcelona/list/movies-everyone-should-watch-at-least-once/" target="_blank" rel="noopener noreferrer">Movies everyone should watch at least once</a>, a Letterboxd list crowd-sourced from Reddit\'s r/movies. The ratings and comments are made up.',
    movies: [
      { title: "Psycho", type: "movie", tags: ["Horror", "Thriller"], rating: "9/10", comment: "Still the blueprint for every twist ending." },
      { title: "2001: A Space Odyssey", type: "movie", tags: ["Sci-fi"], rating: "8/10", comment: "Slow, but watch it on the biggest screen you can find." },
      { title: "Schindler's List", type: "movie", tags: ["War", "Drama"], rating: "10/10", comment: "Hard to watch, harder to forget." },
      { title: "GoodFellas", type: "movie", tags: ["Crime"], rating: "9/10" },
      { title: "Back to the Future", type: "movie", tags: ["Sci-fi", "Comedy"], rating: "9/10", comment: "Perfect Friday night movie." },
      { title: "Lawrence of Arabia", type: "movie", tags: ["Adventure", "War"], rating: "8/10", comment: "It's long, so pick a free afternoon." },
      { title: "The Virgin Suicides", type: "movie", tags: ["Drama"], rating: "7/10" },
      { title: "Come and See", type: "movie", tags: ["War"], rating: "9/10", comment: "The most intense war film I know. Not a casual watch." },
      { title: "The Prince of Egypt", type: "movie", tags: ["Animated", "Musical"], rating: "8/10", comment: "The soundtrack alone is worth it." },
      { title: "The Princess Bride", type: "movie", tags: ["Fantasy", "Comedy"], rating: "9/10", comment: "Funny, sweet and endlessly quotable." },
      { title: "Spirited Away", type: "movie", tags: ["Animated", "Fantasy", "Japanese"], rating: "10/10", comment: "Start here if you've never seen a Ghibli film." },
      { title: "The Shawshank Redemption", type: "movie", tags: ["Drama"], rating: "10/10" },
      { title: "Mad Max: Fury Road", type: "movie", tags: ["Action"], rating: "9/10", comment: "Two hours of pure momentum." },
      { title: "12 Angry Men", type: "movie", tags: ["Drama", "Courtroom"], rating: "9/10", comment: "Almost all in one room, and it's gripping the whole way." },
      { title: "High and Low", type: "movie", tags: ["Crime", "Japanese"], rating: "8/10" },
      { title: "Spider-Man: Into the Spider-Verse", type: "movie", tags: ["Animated", "Superhero"], rating: "9/10", comment: "The best Spider-Man movie, and it isn't close." },
      { title: "Ikiru", type: "movie", tags: ["Drama", "Japanese"], rating: "8/10" },
      { title: "The Apartment", type: "movie", tags: ["Comedy", "Romance"], rating: "8/10", comment: "Funny and sad at the same time." },
      { title: "Fight Club", type: "movie", tags: ["Thriller"], rating: "8/10", comment: "Go in knowing as little as possible." },
      { title: "Do the Right Thing", type: "movie", tags: ["Drama"], rating: "9/10" },
      { title: "Jojo Rabbit", type: "movie", tags: ["Comedy", "War"], rating: "8/10", comment: "Silly until it suddenly isn't." },
      { title: "Heat", type: "movie", tags: ["Crime", "Action"], rating: "9/10", comment: "Worth it for the bank robbery scene alone." },
      { title: "Children of Men", type: "movie", tags: ["Sci-fi"], rating: "9/10", comment: "Watch for the long one-take scenes." },
      { title: "Citizen Kane", type: "movie", tags: ["Drama"], rating: "7/10", comment: "More impressive than fun, but you'll get all the references after." },
      { title: "Harakiri", type: "movie", tags: ["Samurai", "Japanese"], rating: "9/10" }
    ]
  },
  catherine: {
    name: "Catherine",
    note: "Korean dramas Catherine recommended to me in December 2026, in the order she sent them. The comments are hers. She loves detective and medical dramas and mostly skips romance.",
    movies: [
      { title: "Twinkling Watermelon", type: "tv", tags: ["K-drama", "Time travel"] },
      { title: "Sweet Home", type: "tv", tags: ["K-drama", "Horror"], comment: "More of a horror one." },
      { title: "Undercover High School", type: "tv", tags: ["K-drama", "Action", "School"] },
      { title: "Teach You a Lesson", type: "tv", tags: ["K-drama", "Action", "School"] },
      { title: "A Shop for Killers", type: "tv", tags: ["K-drama", "Action", "Thriller"] },
      { title: "Taxi Driver", type: "tv", tags: ["K-drama", "Action", "Vigilante"], comment: "Every season is so good: vigilante stories." },
      { title: "Happiness", type: "tv", tags: ["K-drama", "Zombie"], comment: "Like a zombie movie." },
      { title: "All of Us Are Dead", type: "tv", tags: ["K-drama", "Zombie", "School"], comment: "Another zombie one." },
      { title: "Weak Hero Class", type: "tv", tags: ["K-drama", "Action", "School"], comment: "School bullying." },
      { title: "Study Group", type: "tv", tags: ["K-drama", "Action", "School"], comment: "Full-on OP main character, in a martial arts school setting." },
      { title: "Bad and Crazy", type: "tv", tags: ["K-drama", "Action", "Comedy"], comment: "Pretty fun: the guy fights his alter ego, who sometimes takes over his body." },
      { title: "A Legend of Kitchen Soldier", type: "tv", tags: ["K-drama", "Comedy", "Military"], comment: "Pretty funny if you're into the army and cooking." },
      { title: "First Responders", type: "tv", tags: ["K-drama", "Firefighting"], comment: "Firefighting drama." },
      { title: "Trauma Code: Heroes on Call", type: "tv", tags: ["K-drama", "Medical"], comment: "Highly recommended." },
      { title: "Doctor X (Korean version)", type: "tv", tags: ["K-drama", "Medical"], comment: "There's a Japanese version too, but it's long. The villain is seriously twisted." }
    ]
  },
  mridul: {
    name: "Mridul",
    note: "Films Mridul recommended to me in December 2026, in the order they were sent.",
    movies: [
      { title: "The Pursuit of Happyness (2006)", type: "movie", tags: ["Drama", "True story"] },
      { title: "The Way (2010)", type: "movie", tags: ["Drama", "Travel"] },
      { title: "Wild (2014)", type: "movie", tags: ["Drama", "True story", "Travel"] },
      { title: "Good Will Hunting (1997)", type: "movie", tags: ["Drama"] },
      { title: "The Intern (2015)", type: "movie", tags: ["Comedy", "Drama"] },
      { title: "The Peanut Butter Falcon (2019)", type: "movie", tags: ["Comedy", "Drama", "Adventure"] },
      { title: "The Bucket List (2007)", type: "movie", tags: ["Comedy", "Drama", "Travel"] },
      { title: "The Hundred-Foot Journey (2014)", type: "movie", tags: ["Comedy", "Drama", "Food"] },
      { title: "A Good Year (2006)", type: "movie", tags: ["Comedy", "Romance"] },
      { title: "Frances Ha (2012)", type: "movie", tags: ["Comedy", "Drama"] },
      { title: "Eat Pray Love (2010)", type: "movie", tags: ["Drama", "True story", "Travel"] },
      { title: "Under the Tuscan Sun (2003)", type: "movie", tags: ["Comedy", "Romance", "Travel"] },
      { title: "Chef (2014)", type: "movie", tags: ["Comedy", "Food", "Travel"] },
      { title: "The Secret Life of Walter Mitty (2013)", type: "movie", tags: ["Comedy", "Adventure", "Travel"] }
    ]
  },
  parth: {
    name: "Parth",
    note: "What I've been watching and reading myself, September to December 2026: anime, one Korean drama, then manga, webtoons and a web novel. Taken from my browser history, so only the ones I kept coming back to.",
    movies: [
      { title: "Lovely Runner", type: "tv", tags: ["K-drama", "Romance", "Time travel"], comment: "Watched all 16 episodes." },
      { title: "The Exiled Heavy Knight Knows How to Game the System", type: "tv", tags: ["Anime", "Fantasy", "Isekai"], comment: "Up to episode 20 and still going." },
      { title: "As a Reincarnated Aristocrat, I'll Use My Appraisal Skill to Rise in the World", type: "tv", tags: ["Anime", "Fantasy", "Isekai"], comment: "Finished season 1, now on season 2." },
      { title: "Love Unseen Beneath the Clear Night Sky", type: "tv", tags: ["Anime", "Romance"], comment: "Watched to episode 12." },
      { title: "My Stepmother and Stepsisters Aren't Wicked", type: "tv", tags: ["Anime", "Comedy"] },
      { title: "Rich Girl Caretaker", type: "tv", tags: ["Anime", "Romance", "Comedy"] },
      { title: "Clayface", type: "movie", tags: ["Horror", "Superhero"], comment: "Saw it at the cinema in November." },
      { title: "Maybe Meant to Be", type: "comic", tags: ["Webtoon", "Romance"], comment: "Read all 132 chapters in about ten days." },
      { title: "The Spark in Your Eyes", type: "comic", tags: ["Webtoon", "Romance"], comment: "Read to chapter 183 in four days." },
      { title: "My Slain Dragon Bride", type: "reading", tags: ["Web novel", "Fantasy", "Romance"], comment: "Started the comic, then switched to the novel: up to chapter 171 and still going." },
      { title: "Dealing with Mikadono Sisters Is a Breeze", type: "comic", tags: ["Manga", "Romance", "Comedy"], comment: "Keeping up week by week, chapters 218 to 229." },
      { title: "I Want to End This Love Game", type: "comic", tags: ["Manga", "Romance", "Comedy"], comment: "Up to chapter 11." },
      { title: "Everyone Else Became a Romance Fantasy Heroine, But I Became a Closet Monster", type: "comic", tags: ["Webtoon", "Fantasy"], comment: "Read to chapter 23." },
      { title: "The 100 Girlfriends Who Really, Really, Really, Really, Really Love You", type: "comic", tags: ["Manga", "Romance", "Comedy"], comment: "Read the first 8 chapters." },
      { title: "All-Class Awakening: God Slayer", type: "comic", tags: ["Webtoon", "Action", "Fantasy"], comment: "Read up to around chapter 26, then went looking for season II." }
    ]
  },
  pranav: {
    name: "Pranav",
    note: "Books Pranav recommended to me in December 2026, in the order they came. Pranav has read every one without a comment. The last few are on Pranav's want-to-read list or were recommended to Pranav by others.",
    movies: [
      { title: "Memoirs of a Geisha (Arthur Golden)", type: "reading", tags: ["Historical", "Japanese", "Drama"], comment: "One of Pranav's favourites." },
      { title: "The Terrible Thing That Happened to Barnaby Brocket (John Boyne)", type: "reading", tags: ["Children's", "Fantasy"] },
      { title: "You've Reached Sam (Dustin Thao)", type: "reading", tags: ["Young adult", "Romance", "Fantasy"] },
      { title: "Normal People (Sally Rooney)", type: "reading", tags: ["Literary", "Romance"] },
      { title: "Boy Overboard (Morris Gleitzman)", type: "reading", tags: ["Children's", "Adventure"] },
      { title: "Once (Morris Gleitzman)", type: "reading", tags: ["Children's", "War"], comment: "Pranav hasn't read this one yet." },
      { title: "A Man Called Ove (Fredrik Backman)", type: "reading", tags: ["Drama", "Comedy"] },
      { title: "Before the Coffee Gets Cold (Toshikazu Kawaguchi)", type: "reading", tags: ["Japanese", "Time travel"], comment: "One of Pranav's favourites. The first of the series." },
      { title: "Before the Coffee Gets Cold: Tales from the Cafe (Toshikazu Kawaguchi)", type: "reading", tags: ["Japanese", "Time travel"] },
      { title: "Before Your Memory Fades (Toshikazu Kawaguchi)", type: "reading", tags: ["Japanese", "Time travel"] },
      { title: "Before We Say Goodbye (Toshikazu Kawaguchi)", type: "reading", tags: ["Japanese", "Time travel"] },
      { title: "Before We Forget Kindness (Toshikazu Kawaguchi)", type: "reading", tags: ["Japanese", "Time travel"] },
      { title: "Before I Knew I Loved You (Toshikazu Kawaguchi)", type: "reading", tags: ["Japanese", "Time travel"], comment: "Pranav hasn't read this one yet." },
      { title: "Eleanor Oliphant Is Completely Fine (Gail Honeyman)", type: "reading", tags: ["Drama", "Comedy"] },
      { title: "No Longer Human (Osamu Dazai)", type: "reading", tags: ["Japanese", "Literary"] },
      { title: "The Right Move (Liz Tomforde)", type: "reading", tags: ["Romance", "Sports"] },
      { title: "House of Hollow (Krystal Sutherland)", type: "reading", tags: ["Young adult", "Horror", "Fantasy"] },
      { title: "The Midnight Library (Matt Haig)", type: "reading", tags: ["Fantasy", "Drama"], comment: "Aryan, Pranav's grad buddy, recommended this one too." },
      { title: "The Chibineko Kitchen (Yuta Takahashi)", type: "reading", tags: ["Japanese", "Food"] },
      { title: "How It Feels to Float (Helena Fox)", type: "reading", tags: ["Young adult", "Drama"] },
      { title: "We'll Prescribe You a Cat (Syou Ishida)", type: "reading", tags: ["Japanese", "Cats"] },
      { title: "Strange Weather in Tokyo (Hiromi Kawakami)", type: "reading", tags: ["Japanese", "Romance"] },
      { title: "Orbital (Samantha Harvey)", type: "reading", tags: ["Literary", "Space"] },
      { title: "The Perks of Being a Wallflower (Stephen Chbosky)", type: "reading", tags: ["Young adult", "Drama"] },
      { title: "Taipei Story (R. F. Kuang)", type: "reading", tags: ["Literary"], comment: "On Pranav's want-to-read list. Out 8 September." },
      { title: "Into the Blue (Emma Brodie)", type: "reading", tags: ["Drama"], comment: "On Pranav's want-to-read list." },
      { title: "Dungeon Crawler Carl (Matt Dinniman)", type: "reading", tags: ["Sci-fi", "Comedy", "Action"], comment: "Recommended to Pranav by Aryan, Pranav's grad buddy. Maybe as an audiobook." },
      { title: "The Lantern of Lost Memories (Sanaka Hiiragi)", type: "reading", tags: ["Japanese", "Fantasy"] },
      { title: "The Housekeeper and the Professor (Yoko Ogawa)", type: "reading", tags: ["Japanese", "Drama"] }
    ]
  }
};
