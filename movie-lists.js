// Media recommendation lists, one per person (movies or shows).
// The key (e.g. "test") is what goes in the link: movie-list.html?for=test
// Each entry needs a title; rating and comment are optional (leave rating out
// rather than make one up). note is optional too and may contain HTML (e.g. a link).
// After a change, bump ?v= where this file is loaded (media.html, movie-list.html,
// movie-tracker.html), or browsers keep showing their old copy for up to 10 minutes.

const MOVIE_LISTS = {
  test: {
    name: "Test",
    note: 'Sample list for this prototype. The titles are the top 25 of <a href="https://letterboxd.com/fcbarcelona/list/movies-everyone-should-watch-at-least-once/" target="_blank" rel="noopener noreferrer">Movies everyone should watch at least once</a>, a Letterboxd list crowd-sourced from Reddit\'s r/movies. The ratings and comments are made up.',
    movies: [
      { title: "Psycho", rating: "9/10", comment: "Still the blueprint for every twist ending." },
      { title: "2001: A Space Odyssey", rating: "8/10", comment: "Slow, but watch it on the biggest screen you can find." },
      { title: "Schindler's List", rating: "10/10", comment: "Hard to watch, harder to forget." },
      { title: "GoodFellas", rating: "9/10" },
      { title: "Back to the Future", rating: "9/10", comment: "Perfect Friday night movie." },
      { title: "Lawrence of Arabia", rating: "8/10", comment: "It's long, so pick a free afternoon." },
      { title: "The Virgin Suicides", rating: "7/10" },
      { title: "Come and See", rating: "9/10", comment: "The most intense war film I know. Not a casual watch." },
      { title: "The Prince of Egypt", rating: "8/10", comment: "The soundtrack alone is worth it." },
      { title: "The Princess Bride", rating: "9/10", comment: "Funny, sweet and endlessly quotable." },
      { title: "Spirited Away", rating: "10/10", comment: "Start here if you've never seen a Ghibli film." },
      { title: "The Shawshank Redemption", rating: "10/10" },
      { title: "Mad Max: Fury Road", rating: "9/10", comment: "Two hours of pure momentum." },
      { title: "12 Angry Men", rating: "9/10", comment: "Almost all in one room, and it's gripping the whole way." },
      { title: "High and Low", rating: "8/10" },
      { title: "Spider-Man: Into the Spider-Verse", rating: "9/10", comment: "The best Spider-Man movie, and it isn't close." },
      { title: "Ikiru", rating: "8/10" },
      { title: "The Apartment", rating: "8/10", comment: "Funny and sad at the same time." },
      { title: "Fight Club", rating: "8/10", comment: "Go in knowing as little as possible." },
      { title: "Do the Right Thing", rating: "9/10" },
      { title: "Jojo Rabbit", rating: "8/10", comment: "Silly until it suddenly isn't." },
      { title: "Heat", rating: "9/10", comment: "Worth it for the bank robbery scene alone." },
      { title: "Children of Men", rating: "9/10", comment: "Watch for the long one-take scenes." },
      { title: "Citizen Kane", rating: "7/10", comment: "More impressive than fun, but you'll get all the references after." },
      { title: "Harakiri", rating: "9/10" }
    ]
  },
  catherine: {
    name: "Catherine",
    note: "Korean dramas Catherine recommended to me in December 2026, in the order she sent them. The comments are hers. She loves detective and medical dramas and mostly skips romance.",
    movies: [
      { title: "Twinkling Watermelon" },
      { title: "Sweet Home", comment: "More of a horror one." },
      { title: "Undercover High School" },
      { title: "Teach You a Lesson" },
      { title: "A Shop for Killers" },
      { title: "Taxi Driver", comment: "Every season is so good: vigilante stories." },
      { title: "Happiness", comment: "Like a zombie movie." },
      { title: "All of Us Are Dead", comment: "Another zombie one." },
      { title: "Weak Hero Class", comment: "School bullying." },
      { title: "Study Group", comment: "Full-on OP main character, in a martial arts school setting." },
      { title: "Bad and Crazy", comment: "Pretty fun: the guy fights his alter ego, who sometimes takes over his body." },
      { title: "A Legend of Kitchen Soldier", comment: "Pretty funny if you're into the army and cooking." },
      { title: "First Responders", comment: "Firefighting drama." },
      { title: "Trauma Code: Heroes on Call", comment: "Highly recommended." },
      { title: "Doctor X (Korean version)", comment: "There's a Japanese version too, but it's long. The villain is seriously twisted." }
    ]
  },
  parth: {
    name: "Parth",
    note: "What I've been watching and reading myself, September to December 2026: anime, one Korean drama, then manga, webtoons and a web novel. Taken from my browser history, so only the ones I kept coming back to.",
    movies: [
      { title: "Lovely Runner", comment: "Korean drama. Watched all 16 episodes." },
      { title: "The Exiled Heavy Knight Knows How to Game the System", comment: "Anime. Up to episode 20 and still going." },
      { title: "As a Reincarnated Aristocrat, I'll Use My Appraisal Skill to Rise in the World", comment: "Anime. Finished season 1, now on season 2." },
      { title: "Love Unseen Beneath the Clear Night Sky", comment: "Anime. Watched to episode 12." },
      { title: "My Stepmother and Stepsisters Aren't Wicked", comment: "Anime." },
      { title: "Rich Girl Caretaker", comment: "Anime." },
      { title: "Maybe Meant to Be", comment: "Webtoon. Read all 132 chapters in about ten days." },
      { title: "The Spark in Your Eyes", comment: "Webtoon. Read to chapter 183 in four days." },
      { title: "My Slain Dragon Bride", comment: "Web novel. Started the comic, then switched to the novel: up to chapter 171 and still going." },
      { title: "Dealing with Mikadono Sisters Is a Breeze", comment: "Manga. Keeping up week by week, chapters 218 to 229." },
      { title: "I Want to End This Love Game", comment: "Manga. Up to chapter 11." },
      { title: "Everyone Else Became a Romance Fantasy Heroine, But I Became a Closet Monster", comment: "Webtoon. Read to chapter 23." },
      { title: "The 100 Girlfriends Who Really, Really, Really, Really, Really Love You", comment: "Manga. Read the first 8 chapters." }
    ]
  }
};
