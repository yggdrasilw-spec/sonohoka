import {portfolioTeacherRoutes} from './portfolio-teacher-routes.mjs';
const host = 'https://yggdrasilw-spec.github.io';
const math = '/shogakusansu-trial/';
const routes = {
  practice: '/sansu-hitotsuzutsu/', step: math, 'step-map': math,
  checkup: math + 'checkup/', lecture: math + 'tutor-lab/',
  'teacher-home': math + 'teacher-demo/', 'teacher-check': math + 'teacher-demo/depth/choice.html',
  'child-map': math + 'teacher-demo/depth/choice.html',
  'teacher-early': math + 'teacher-demo/depth/early.html', 'teacher-upper': math + 'teacher-demo/depth/upper.html',
  'teacher-five': math + 'teacher-demo/depth/index.html', 'teacher-three': math + 'teacher-demo/depth/three.html',
  'teacher-stories': math + 'teacher-demo/depth/stories.html'
};
const kankenRoutes = Object.fromEntries([5,6,7,8,9,10].map(grade=>['kanken-'+grade,{
  path:'/kanji-hint-drill/kanken'+grade+'/',appId:grade===10?'edu-app-172':'edu-kanken-'+grade,schoolGrade:11-grade
}]));
const registeredRoutes = {...portfolioTeacherRoutes,...kankenRoutes};
const states = ['entry','question','hint','incorrect','correct','explanation','example','paused','results','map','detail','practice'];
const fields = {concept:64, unit:64, problem:96, step:64, detail:96};
const divisionLectureUnit = 'division-column/3';
const divisionLectureVariant = 'lecture-divpen';
const hasDivisionLecture = (unit,detail) => unit === divisionLectureUnit && detail === divisionLectureVariant;
const marker = '[edu-teacher-review/v1] ';
const token = (value, max) => typeof value === 'string' && value.length <= max &&
  /^[a-zA-Z0-9][a-zA-Z0-9_.:/-]*$/.test(value) ? value : undefined;

export function teacherContext(input) {
  const surface = input?.surface;
  if (!Object.hasOwn(routes, surface) && !Object.hasOwn(registeredRoutes, surface)) return null;
  const result = {surface, state:states.includes(input.state) ? input.state : 'entry'};
  for (const [key, max] of Object.entries(fields)) {
    const value = token(input[key], max);
    if (surface === 'practice' && key === 'detail' && !hasDivisionLecture(input.unit,value)) continue;
    if (value && (!Object.hasOwn(kankenRoutes,surface) || kankenField(kankenRoutes[surface],key,value))) result[key] = value;
  }
  return result;
}

function kankenField(route,key,value) {
  switch(key) {
    case 'unit': return /^g[1-6]-[0-9]{2}$/.test(value) && Number(value[1])<=route.schoolGrade;
    case 'concept': return /^[a-z0-9][a-z0-9.-]*$/.test(value);
    case 'problem': return /^(?:k[a-zA-Z0-9_.-]+|assessment-[a-zA-Z0-9_.-]+|utf:[A-Za-z0-9_-]+)$/.test(value);
    case 'step': return /^q-[1-9][0-9]{0,3}(?:\/part-[1-9][0-9]{0,3})?$/.test(value);
    case 'detail': return /^(practice|unseen|retry|supplement)\/(none|cue|shown)\/(ready|checking|pending|confirmed)$/.test(value);
    default: return false;
  }
}

export function reproduction(context) {
  if (!context) return null;
  const {surface, unit, concept, step, detail} = context;
  if (Object.hasOwn(kankenRoutes,surface)) {
    const safe = teacherContext(context);
    const url = new URL(kankenRoutes[surface].path,host);
    for (const [key,param] of [['unit','review-unit'],['concept','review-section'],
      ['problem','review-problem'],['step','review-step']]) {
      if (safe[key]) url.searchParams.set(param,safe[key]);
    }
    return url.href;
  }
  const portfolio = Object.hasOwn(portfolioTeacherRoutes, surface) ? portfolioTeacherRoutes[surface] : null;
  const path = portfolio?.path ?? (Object.hasOwn(routes, surface) ? routes[surface] : null);
  if (!path) return null;
  const url = new URL(path, host);
  if (portfolio?.modes?.includes(unit)) url.searchParams.set('review-mode', unit);
  if (surface === 'practice' && unit) {
    url.hash = unit;
    if (hasDivisionLecture(unit,detail)) url.searchParams.set('lecture','divpen');
  }
  if (surface === 'lecture' && unit && /^[a-z0-9-]+$/.test(unit)) {
    url.hash = 'watch/' + unit;
    if (/^[1-9][0-9]?$/.test(step)) url.searchParams.set('frame',step);
    if (/^[1-9][0-9]?-(main|alt|talk)$/.test(detail)) url.searchParams.set('example',detail);
  }
  if (surface === 'step' && unit) url.searchParams.set('topic',unit);
  if (surface === 'step-map') url.searchParams.set('view','map');
  if (surface === 'checkup' && (unit || concept)) url.searchParams.set('review-topic',unit || concept);
  if (surface === 'child-map') url.searchParams.set('view','map');
  if (['teacher-check','teacher-early','teacher-upper','child-map'].includes(surface) && /^g[1-6]$/.test(unit)) {
    url.searchParams.set('g',unit.slice(1));
  }
  return url.href;
}

export function submissionComment(comment, context) {
  return context ? marker + JSON.stringify(context) + '\n' + comment : comment;
}

export function readTeacherReview(record) {
  const raw = record.comment || '';
  if (record.screenId !== 'teacher-review' || !raw.startsWith(marker)) return {comment:raw};
  const end = raw.indexOf('\n');
  if (end < 0 || end > 520) return {comment:raw};
  try {
    const context = teacherContext(JSON.parse(raw.slice(marker.length,end)));
    const registered = context && Object.hasOwn(registeredRoutes, context.surface)
      ? registeredRoutes[context.surface] : null;
    if (context && (!registered || registered.appId === record.appId)) {
      return {comment:raw.slice(end + 1), context, url:reproduction(context)};
    }
  } catch {}
  return {comment:raw};
}
