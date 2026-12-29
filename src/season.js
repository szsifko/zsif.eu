//season and weather of the scene. Every visit starts in the season of today's date; the season buttons
//switch it only while the page stays open. Autumn is overcast and hazy with passing showers, winter is
//grey with snow showers on about every second day; the day decides, so every visitor sees the same
//weather on the same day. ?wetter=sonne|bewoelkt|regen|schnee in the address overrides it,
//?datum=2026-12-24 pretends another day (for the holidays).
export const SEASONS = ['fruehling', 'sommer', 'herbst', 'winter'];

function seasonOfDate(date) {
  const month = date.getMonth();
  if (month >= 2 && month <= 4) {
    return 'fruehling';
  }
  if (month >= 5 && month <= 7) {
    return 'sommer';
  }
  if (month >= 8 && month <= 10) {
    return 'herbst';
  }
  return 'winter';
}

//stable pseudo random 0..1 for a calendar day
function dayChance(date) {
  const day = Math.floor((date.getTime() - date.getTimezoneOffset() * 60000) / 86400000);
  const x = Math.sin(day * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

//rain and snow come as showers with dry spells in between, see the precipitation in scenery.js
function weatherOf(season, date) {
  const forced = new URLSearchParams(window.location.search).get('wetter');
  const presets = {
    sonne: { overcast: false, rain: false, snow: false },
    bewoelkt: { overcast: true, rain: false, snow: false },
    regen: { overcast: true, rain: true, snow: false },
    schnee: { overcast: true, rain: true, snow: true },
  };
  if (presets[forced]) {
    return presets[forced];
  }
  if (season === 'herbst') {
    return presets.regen;
  }
  //april weather: mostly sunny with now and then a short shower, a rainbow after it
  if (season === 'fruehling') {
    return { overcast: false, rain: true, snow: false, april: true };
  }
  if (season === 'winter') {
    return { overcast: true, rain: dayChance(date) < 0.5, snow: true };
  }
  return presets.sonne;
}

function chooseToday() {
  const forced = new URLSearchParams(window.location.search).get('datum');
  const date = forced ? new Date(`${forced}T12:00`) : null;
  return date && !Number.isNaN(date.getTime()) ? date : new Date();
}

const today = chooseToday();
//live bindings: importers always see the current season and weather after a switch
export let SEASON = seasonOfDate(today);
export let WEATHER = weatherOf(SEASON, today);

export const isAutumn = () => SEASON === 'herbst';
//from mid October on, the butterflies and bees are gone for the year
export const isLateAutumn = () => SEASON === 'herbst' && ((today.getMonth() === 9 && today.getDate() >= 15) || today.getMonth() === 10);
//the heating smokes from the chimney in autumn and winter
export const isHeatingSeason = () => SEASON === 'herbst' || SEASON === 'winter';

//'weihnachten' switches to the festive winter scene with the christmas decoration; active automatically
//from December 20th to 30th, the button simply mirrors what visitors already see during those days
let christmasPreview = false;
export const currentSeasonKey = () => (christmasPreview ? 'weihnachten' : SEASON);

//switch to another season while the page is open; the scene is then rebuilt by the caller
export function chooseSeason(season) {
  christmasPreview = season === 'weihnachten';
  SEASON = christmasPreview ? 'winter' : season;
  WEATHER = weatherOf(SEASON, today);
}

//christmas lights and the tree in the window from the 20th to the 30th of December
export const isChristmas = () => christmasPreview || (today.getMonth() === 11 && today.getDate() >= 20 && today.getDate() <= 30);
//fireworks on new year's eve
export const isNewYearsEve = () => today.getMonth() === 11 && today.getDate() === 31;
export const isSpring = () => SEASON === 'fruehling';
//my birthday: a present waits next to the front door
export const isBirthday = () => today.getMonth() === 9 && today.getDate() === 16;