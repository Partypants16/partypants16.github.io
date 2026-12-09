// Media recommendation lists, one per person (movies, shows, manga or reading).
// The key (e.g. "test") is what goes in the link: movie-list.html?for=test
// Each entry needs a title and a type: "movie", "tv", "comic" (manga, webtoons,
// comics) or "reading" (books, novels); the list page shows it as a tag.
// rating and comment are optional (leave rating out
// rather than make one up). note is optional too and may contain HTML (e.g. a link).
// After a change, bump ?v= where this file is loaded (media.html, movie-list.html,
// movie-tracker.html), or browsers keep showing their old copy for up to 10 minutes.

const MOVIE_LISTS = {
  test: {
    name: "Test",
    note: 'Sample list for this prototype. The titles are the top 25 of <a href="https://letterboxd.com/fcbarcelona/list/movies-everyone-should-watch-at-least-once/" target="_blank" rel="noopener noreferrer">Movies everyone should watch at least once</a>, a Letterboxd list crowd-sourced from Reddit\'s r/movies. The ratings and comments are made up.',
    movies: [
      { title: "Psycho", type: "movie", rating: "9/10", comment: "Still the blueprint for every twist ending." },
      { title: "2001: A Space Odyssey", type: "movie", rating: "8/10", comment: "Slow, but watch it on the biggest screen you can find." },
      { title: "Schindler's List", type: "movie", rating: "10/10", comment: "Hard to watch, harder to forget." },
      { title: "GoodFellas", type: "movie", rating: "9/10" },
      { title: "Back to the Future", type: "movie", rating: "9/10", comment: "Perfect Friday night movie." },
      { title: "Lawrence of Arabia", type: "movie", rating: "8/10", comment: "It's long, so pick a free afternoon." },
      { title: "The Virgin Suicides", type: "movie", rating: "7/10" },
      { title: "Come and See", type: "movie", rating: "9/10", comment: "The most intense war film I know. Not a casual watch." },
      { title: "The Prince of Egypt", type: "movie", rating: "8/10", comment: "The soundtrack alone is worth it." },
      { title: "The Princess Bride", type: "movie", rating: "9/10", comment: "Funny, sweet and endlessly quotable." },
      { title: "Spirited Away", type: "movie", rating: "10/10", comment: "Start here if you've never seen a Ghibli film." },
      { title: "The Shawshank Redemption", type: "movie", rating: "10/10" },
      { title: "Mad Max: Fury Road", type: "movie", rating: "9/10", comment: "Two hours of pure momentum." },
      { title: "12 Angry Men", type: "movie", rating: "9/10", comment: "Almost all in one room, and it's gripping the whole way." },
      { title: "High and Low", type: "movie", rating: "8/10" },
      { title: "Spider-Man: Into the Spider-Verse", type: "movie", rating: "9/10", comment: "The best Spider-Man movie, and it isn't close." },
      { title: "Ikiru", type: "movie", rating: "8/10" },
      { title: "The Apartment", type: "movie", rating: "8/10", comment: "Funny and sad at the same time." },
      { title: "Fight Club", type: "movie", rating: "8/10", comment: "Go in knowing as little as possible." },
      { title: "Do the Right Thing", type: "movie", rating: "9/10" },
      { title: "Jojo Rabbit", type: "movie", rating: "8/10", comment: "Silly until it suddenly isn't." },
      { title: "Heat", type: "movie", rating: "9/10", comment: "Worth it for the bank robbery scene alone." },
      { title: "Children of Men", type: "movie", rating: "9/10", comment: "Watch for the long one-take scenes." },
      { title: "Citizen Kane", type: "movie", rating: "7/10", comment: "More impressive than fun, but you'll get all the references after." },
      { title: "Harakiri", type: "movie", rating: "9/10" }
    ]
  },
  catherine: {
    name: "Catherine",
    note: "Korean dramas Catherine recommended to me in December 2026, in the order she sent them. The comments are hers. She loves detective and medical dramas and mostly skips romance.",
    movies: [
      { title: "Twinkling Watermelon", type: "tv" },
      { title: "Sweet Home", type: "tv", comment: "More of a horror one." },
      { title: "Undercover High School", type: "tv" },
      { title: "Teach You a Lesson", type: "tv" },
      { title: "A Shop for Killers", type: "tv" },
      { title: "Taxi Driver", type: "tv", comment: "Every season is so good: vigilante stories." },
      { title: "Happiness", type: "tv", comment: "Like a zombie movie." },
      { title: "All of Us Are Dead", type: "tv", comment: "Another zombie one." },
      { title: "Weak Hero Class", type: "tv", comment: "School bullying." },
      { title: "Study Group", type: "tv", comment: "Full-on OP main character, in a martial arts school setting." },
      { title: "Bad and Crazy", type: "tv", comment: "Pretty fun: the guy fights his alter ego, who sometimes takes over his body." },
      { title: "A Legend of Kitchen Soldier", type: "tv", comment: "Pretty funny if you're into the army and cooking." },
      { title: "First Responders", type: "tv", comment: "Firefighting drama." },
      { title: "Trauma Code: Heroes on Call", type: "tv", comment: "Highly recommended." },
      { title: "Doctor X (Korean version)", type: "tv", comment: "There's a Japanese version too, but it's long. The villain is seriously twisted." }
    ]
  },
  parth: {
    name: "Parth",
    note: "What I've been watching and reading myself, September to December 2026: anime, one Korean drama, then manga, webtoons and a web novel. Taken from my browser history, so only the ones I kept coming back to.",
    movies: [
      { title: "Lovely Runner", type: "tv", comment: "Korean drama. Watched all 16 episodes." },
      { title: "The Exiled Heavy Knight Knows How to Game the System", type: "tv", comment: "Anime. Up to episode 20 and still going." },
      { title: "As a Reincarnated Aristocrat, I'll Use My Appraisal Skill to Rise in the World", type: "tv", comment: "Anime. Finished season 1, now on season 2." },
      { title: "Love Unseen Beneath the Clear Night Sky", type: "tv", comment: "Anime. Watched to episode 12." },
      { title: "My Stepmother and Stepsisters Aren't Wicked", type: "tv", comment: "Anime." },
      { title: "Rich Girl Caretaker", type: "tv", comment: "Anime." },
      { title: "Clayface", type: "movie", comment: "Saw it at the cinema in November." },
      { title: "Maybe Meant to Be", type: "comic", comment: "Webtoon. Read all 132 chapters in about ten days." },
      { title: "The Spark in Your Eyes", type: "comic", comment: "Webtoon. Read to chapter 183 in four days." },
      { title: "My Slain Dragon Bride", type: "reading", comment: "Web novel. Started the comic, then switched to the novel: up to chapter 171 and still going." },
      { title: "Dealing with Mikadono Sisters Is a Breeze", type: "comic", comment: "Manga. Keeping up week by week, chapters 218 to 229." },
      { title: "I Want to End This Love Game", type: "comic", comment: "Manga. Up to chapter 11." },
      { title: "Everyone Else Became a Romance Fantasy Heroine, But I Became a Closet Monster", type: "comic", comment: "Webtoon. Read to chapter 23." },
      { title: "The 100 Girlfriends Who Really, Really, Really, Really, Really Love You", type: "comic", comment: "Manga. Read the first 8 chapters." },
      { title: "All-Class Awakening: God Slayer", type: "comic", comment: "Webtoon. Read up to around chapter 26, then went looking for season II." }
    ]
  }
};
