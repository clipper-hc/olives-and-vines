// Everything you update as the real work advances lives in this file.
//
// 1. STAGES: change a stage and the game map changes with it.
// 2. DIARY: add an entry at the top of the list. It appears in the diary and
//    in the story card for that place inside the game.
//    For a photo, put the file in a "photos" folder and write
//    photo: "photos/my-file.jpg". With no photo, a drawing from the game is used.

window.CONTENT = {
  places: {
    olives: {
      name: "Los olivos viejos",
      stage: "recovering", // "recovering" or "recovered"
      status: "en marcha",
    },
    terraces: {
      name: "Los bancales",
      stage: "broken", // "broken" or "rebuilt"
      status: "por reconstruir",
    },
    vineyard: {
      name: "La futura viña",
      stage: "overgrown", // "overgrown", "cleared", "planted" or "producing"
      status: "en proyecto",
    },
  },

  diary: [
    {
      place: "vineyard",
      date: "",
      title: "Una viña que todavía no existe",
      text: "Queremos plantar Vijiriego, una uva blanca propia de esta zona de Granada. Antes hay que preparar la tierra.",
      photo: "",
      alt: "",
    },
    {
      place: "terraces",
      date: "",
      title: "Los muros que sujetan la ladera",
      text: "A la ladera la sujetan los bancales, unas terrazas antiguas con muros de piedra. Queremos recuperarlos, porque ahí crecerán las cepas.",
      photo: "",
      alt: "",
    },
    {
      place: "olives",
      date: "",
      title: "Olivos nuevos junto a los viejos",
      text: "Hemos ido plantando olivos jóvenes al lado de los que sobrevivieron.",
      photo: "",
      alt: "",
    },
    {
      place: "olives",
      date: "",
      title: "Los que seguían ahí",
      text: "Nuestra familia tenía olivos en esta tierra. Algunos siguen en pie, y los estamos recuperando.",
      photo: "",
      alt: "",
    },
  ],
};
