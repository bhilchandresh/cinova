import addSvg from '../assets/svg/add.svg';
import addFriendSvg from '../assets/svg/addfriend.svg';
import backwordSvg from '../assets/svg/backword.svg';
import callSvg from '../assets/svg/call.svg';
import chatSvg from '../assets/svg/chat.svg';
import copySvg from '../assets/svg/copy.svg';
import dashboardSvg from '../assets/svg/dashboard.svg';
import deleteSvg from '../assets/svg/delete.svg';
import doneSvg from '../assets/svg/done.svg';
import exitSvg from '../assets/svg/exit.svg';
import fileSvg from '../assets/svg/file.svg';
import filterSvg from '../assets/svg/filter.svg';
import forwordSvg from '../assets/svg/forword.svg';
import hostSvg from '../assets/svg/host.svg';
import infoSvg from '../assets/svg/info.svg';
import joinRoomSvg from '../assets/svg/joinroom.svg';
import keySvg from '../assets/svg/key.svg';
import lockSvg from '../assets/svg/lock.svg';
import logoutSvg from '../assets/svg/logout.svg';
import mailSvg from '../assets/svg/mail.svg';
import movieSvg from '../assets/svg/movie.svg';
import pasteSvg from '../assets/svg/paste.svg';
import personSingleSvg from '../assets/svg/personsingle.svg';
import playSvg from '../assets/svg/play.svg';
import playBoldSvg from '../assets/svg/playbold.svg';
import queueSvg from '../assets/svg/queue.svg';
import removeFriendSvg from '../assets/svg/removefriend.svg';
import searchSvg from '../assets/svg/search.svg';
import sendSvg from '../assets/svg/send.svg';
import shieldSvg from '../assets/svg/shield.svg';
import siteNavigateSvg from '../assets/svg/sitenavigate.svg';
import syncSvg from '../assets/svg/sync.svg';
import timeSvg from '../assets/svg/time...svg';
import tvSvg from '../assets/svg/tv.svg';
import twoPeopleSvg from '../assets/svg/twopeople.svg';
import uploadSvg from '../assets/svg/upload.svg';
import vcallSvg from '../assets/svg/vcall.svg';
import videoSvg from '../assets/svg/video.svg';
import watchHistorySvg from '../assets/svg/watchhistory.svg';

export const SVG_ASSETS = {
  add: addSvg,
  addfriend: addFriendSvg,
  backword: backwordSvg,
  call: callSvg,
  chat: chatSvg,
  copy: copySvg,
  dashboard: dashboardSvg,
  delete: deleteSvg,
  done: doneSvg,
  exit: exitSvg,
  file: fileSvg,
  filter: filterSvg,
  forword: forwordSvg,
  host: hostSvg,
  info: infoSvg,
  joinroom: joinRoomSvg,
  key: keySvg,
  lock: lockSvg,
  logout: logoutSvg,
  mail: mailSvg,
  movie: movieSvg,
  paste: pasteSvg,
  personsingle: personSingleSvg,
  play: playSvg,
  playbold: playBoldSvg,
  queue: queueSvg,
  removefriend: removeFriendSvg,
  search: searchSvg,
  send: sendSvg,
  shield: shieldSvg,
  sitenavigate: siteNavigateSvg,
  sync: syncSvg,
  time: timeSvg,
  tv: tvSvg,
  twopeople: twoPeopleSvg,
  upload: uploadSvg,
  vcall: vcallSvg,
  video: videoSvg,
  watchhistory: watchHistorySvg,
};

/**
 * Renders an SVG asset from src/assets/svg using CSS masking so it inherits
 * Tailwind `text-*` color classes (`currentColor`) cleanly on dark backgrounds.
 */
export default function AssetSvgIcon({ name, className = 'h-4 w-4', ariaLabel }) {
  const src = SVG_ASSETS[name];
  if (!src) return null;

  const maskStyle = {
    backgroundColor: 'currentColor',
    WebkitMaskImage: `url("${src}")`,
    maskImage: `url("${src}")`,
    WebkitMaskRepeat: 'no-repeat',
    maskRepeat: 'no-repeat',
    WebkitMaskPosition: 'center',
    maskPosition: 'center',
    WebkitMaskSize: 'contain',
    maskSize: 'contain',
  };

  return (
    <span
      role={ariaLabel ? 'img' : undefined}
      aria-label={ariaLabel}
      aria-hidden={ariaLabel ? undefined : true}
      style={maskStyle}
      className={`inline-block shrink-0 ${className}`}
    />
  );
}
