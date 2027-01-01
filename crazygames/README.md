# The CrazyGames copy

`node crazygames/build.js <empty folder>` makes the copy of the game for [CrazyGames](https://developer.crazygames.com/). Zip what is in that folder and upload it. The game itself does not change. What is different in the copy, and why, is at the top of `build.js`.

- `--alex` keeps Alex Gurthold in it
- `crazygames.js` tells CrazyGames when somebody is playing, and listens to its mute button
- `fonts/` has the letters of the game (SIL Open Font License), so that nothing comes from Google
- `shop-pictures.js` has the shop pictures with "Gurth Boss" instead of the joke brands. After new clothes, make it again: open the copy in Chrome, type `saveShopPictures()` in the console, and put the download here
