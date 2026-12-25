// The recordings under the shorts. All three are CC0 (public domain), so they
// need no credit; it is given here anyway. `start` puts a bar line on frame 0.
export const TRACKS = {
  shake: {
    file: "make-funk.mp3", title: "Make Funk", by: "HoliznaCC0", page: "https://freemusicarchive.org/music/holiznacc0/bassic/make-funk/",
    url: "https://files.freemusicarchive.org/storage-freemusicarchive-org/tracks/gvipQswrNI4uF5PNymw5d1cWq9gqqdTIsgHDMKCJ.mp3",
    sha256: "4631f55b7fc2a021f24b22f60ec87735cf9163638b3a79ac1719ea3515949f9c", start: 2.99, level: 0.13,
  },
  "comes-with": {
    file: "grab-a-partner.mp3", title: "Grab A Partner", by: "Loyalty Freak Music", page: "https://loyaltyfreakmusic.com/",
    url: "https://loyaltyfreakmusic.com/wp-content/uploads/2020/09/Loyalty-Freak-Music-ROLLER-DISCO-DANCE-DANCE-.zip", inZip: "*05 Grab A Partner.mp3",
    sha256: "88dde7379043a32dc4ee380ab25a4ebd1c21d0ff1dd0aedd52b75cf51cadeb67", start: 20.28, level: 0.115,
  },
  "sausage-roll": {
    file: "last-energy.mp3", title: "Last Energy For The Day", by: "Loyalty Freak Music", page: "https://loyaltyfreakmusic.com/",
    url: "https://files.freemusicarchive.org/storage-freemusicarchive-org/music/Music_for_Video/Loyalty_Freak_Music/ROLLER_DISCO_DANCE_DANCE/Loyalty_Freak_Music_-_08_-_Last_Energy_For_The_Day.mp3",
    sha256: "06b3cd55c2ec31416a840258a35bd1c6be3d4f1622c804d8b1349139ecc32789", start: 48.89, level: 0.13,
  },
} as const;
