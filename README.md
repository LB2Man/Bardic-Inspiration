# 🎻 Bardic Inspiration

A browser-based soundboard for Dungeon Masters. Switch from tavern music to a battle theme, loop a track, or trigger a thunderclap without interrupting the music.

**[Open Bardic Inspiration](https://bardic-inspiration-six.vercel.app/)** · No account or installation required.

## Run a session

1. Choose **Music** under **Add to**. Select **Upload audio** to add one or more files, or paste a YouTube video link. After pasting, you can enter a **Nickname** and pick or create a **Folder** before clicking **Add link**. Leave the nickname blank to use the video title. The folder stays selected for your next track.
2. Click a track to play it. Use **Loop** to keep it going and **Volume** to adjust playback.
3. Set **Crossfade**, then click another track to transition. Choose **Off** for an immediate switch.
4. Change **Add to** to **Sound effects** and add your cues. Click an effect to start it and click again to stop it.

Use **Stop all** when you need silence. It stops playback and closes YouTube effect tabs that the board still controls.

## Organize your music

- Choose **＋ New folder** under **Music**. New music goes into the selected folder.
- To move an existing track, click **Edit**, choose a folder, and click **Save**.
- Drag the handle beside a track to reorder it. You can also focus the handle and use the up and down arrow keys.
- Select **All music** to see every track or **Unfiled** to find tracks without a folder.
- Use **Edit folder** to rename or delete the selected folder. Deleting a folder keeps its tracks in **Unfiled**.

Sound effects stay visible when you switch music folders.

## Uploaded audio and YouTube

| | Uploaded audio | YouTube links |
| --- | --- | --- |
| Music transitions | Two files can overlap during a crossfade. | Between two YouTube tracks, the first fades out before the next fades in. |
| Sound effects | Play alongside music inside the board. | Open in a separate YouTube tab with its own volume control. |
| Best use | Short cues and precisely timed transitions. | Music you already have bookmarked. |

For a cue that needs to land exactly on time, upload a file. YouTube playback depends on your connection and browser settings. If an effect tab doesn't open, allow pop-ups for Bardic Inspiration. If playback doesn't start, press play in the YouTube tab.

## Where your library lives

Your library stays in the same browser profile on the same device. Links, folders, track order, and settings use `localStorage`. Uploaded audio files use IndexedDB. Bardic Inspiration has no account system or server-side library. YouTube links still use YouTube's online services.

**Keep your original audio files.** Clearing site data removes the saved library. Opening the site on another device, in a different browser profile, or at a different website address starts a separate library. The Vercel and Netlify versions have separate browser libraries.

To delete one item, choose **Edit → Remove**. To remove all tracks, sound effects, and folders, choose **Clear library**. Both actions ask for confirmation.

## Run locally

The app uses HTML, CSS, and vanilla JavaScript. There is no build step. With Git and Python 3 installed, run the following commands.

```sh
git clone https://github.com/LB2Man/Bardic-Inspiration.git
cd Bardic-Inspiration
python -m http.server 8000 --bind 127.0.0.1
```

Open [http://127.0.0.1:8000](http://127.0.0.1:8000). On Windows, use `py` if `python` isn't available. The local preview has its own library, separate from the live site.

## Project structure

| File | Purpose |
| --- | --- |
| [index.html](index.html) | Page layout, styling, player controls, and dialogs |
| [engine.js](engine.js) | Audio playback, YouTube player, transitions, and browser storage |
| [simple.js](simple.js) | Imports, folder management, track ordering, editing, and sound effect controls |

## Deployment

The primary live site is hosted on Vercel (Hobby plan). Connect the repository, choose the **Other** framework preset, skip the build step, and serve the repository root (`.`). The [previous Netlify deployment](https://bardic-inspiration.netlify.app/) remains available during the migration.
