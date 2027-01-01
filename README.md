# Midnight Olympics

A party board game for your TV. Split the room into teams, race down a neon street, take on challenges, bet your medals, and try to be first to the rooftop.

Made for a New Year's Eve party, but it works any night. **It is a drinking game for adults**: many cards involve drinking, and some are flirty or explicit. You can turn that down or off (see [Make it yours](#make-it-yours)).

![The street, with four teams at the start](docs/board.jpg)

## Play

1. Download [`midnight-olympics.html`](midnight-olympics.html) (open it and press the **Download raw file** button).
2. Double-click it. It opens in your browser. Chrome is what it has been tested in.
3. Connect the computer to your TV and press **Full screen**.
4. Add everyone, press **Shuffle teams**, then **Start the game**.

There is nothing to install and no account. It is one file, and it works offline except for the photo-guessing game and Spotify.

**Good to have:** 8 to 13 people, drinks, plastic cups, ping pong balls, a deck of cards and a table. The setup screen lists every supply. Turn off what you don't have and those challenges disappear.

A game with 4 teams and 24 spaces takes about 55 to 100 minutes. The setup screen shows an estimate for your group, and you can make the street longer in the middle of a game.

## How it works

- On your turn, roll and move. The space decides what happens: a duel, a dare, a TV game, the casino, a new house rule.
- Winning challenges earns **medals**. The most medals wins, not the fastest team.
- Reaching the rooftop earns 3 medals and starts the final, where every team bets what it has.

![A head-to-head challenge](docs/challenge.jpg)

![One of the TV games](docs/tv-game.jpg)

## Make it yours

| Setting | What it does |
|---|---|
| **New Year's Eve mode** | Midnight countdown and New Year's wording. Turns itself on for December 31; otherwise it is off until you turn it on. |
| **Spice** | Tame, Flirty or Unhinged. |
| **Not drinking / No touching** | Set per person. |
| **Keep apart** | Two people who should never be on the same team. |
| **Supplies, Spaces** | Turn off anything you don't have or don't like. |
| **Review cards, Edit challenges** | Go through every card, switch it off, rewrite it, or add your own. |
| **Simple graphics** | For slower computers. |

Most of these are also in the **Host menu** during a game.

## Control it from your phone (optional)

The phone shows the same buttons as the TV, and guests can add their own name and photo with it. It needs a small helper running on the same computer as the game.

1. Download [`phone-remote.pl`](phone-remote.pl) as well.
2. Run it:
   - **Mac or Linux:** open Terminal and run `perl ~/Downloads/phone-remote.pl`
   - **Windows:** install [Git for Windows](https://git-scm.com/download/win), open **Git Bash**, and run the same command
3. Open the address it shows on your phone. Both need to be on the same Wi-Fi.
4. In the game, turn on **Phone remote**.

If the phone can't connect, allow the connection when your computer's firewall asks. Use it on your home Wi-Fi, not a public network: the connection is not encrypted, and anyone with the address can press buttons.

![Signing up and playing from a phone](docs/phone.jpg)

## Spotify (optional)

The game can play a song at big moments and then give you your music back. It needs Spotify Premium and your own Spotify developer app; **Connect Spotify** in the game explains each step.

Before you set it up, know that [Spotify's developer policy](https://developer.spotify.com/policy) does not allow games built on its platform. Using it is your decision. Everything else works without it.

## Privacy

Names, photos and settings stay in your browser on your computer. Nothing is uploaded, and there is no tracking. The photo-guessing game loads pictures from Wikipedia, and Spotify is contacted only if you connect it.

## Change the code

You need [Node.js](https://nodejs.org).

```sh
npm install
npm test
npm run build
```

The build writes `midnight-olympics.html`. Challenges are in `src/challenges.js`, TV games in `src/tv.js`, `src/games.js`, `src/viral.js` and `src/shows.js`, and the rules in `src/logic.js`.

## Credits

Code is under the [MIT license](LICENSE). 3D graphics use [three.js](https://threejs.org) (MIT). Some answer lists come from [Wikidata](https://www.wikidata.org) (CC0). Pictures in the photo-guessing game come from Wikipedia and Wikimedia Commons under their own licenses.

This is a fan-made party game. It is not affiliated with the Olympic Games, Spotify, or any brand or person mentioned in it. Please drink responsibly.
