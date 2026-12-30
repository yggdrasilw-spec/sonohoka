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
const states = ['entry','question','hint','incorrect','correct','explanation','example','paused','results','map','detail','practice'];
const fields = {concept:64, unit:64, problem:96, step:64, detail:96};
const marker = '[edu-teacher-review/v1] ';
const token = (value, max) => typeof value === 'string' && value.length <= max &&
  /^[a-zA-Z0-9][a-zA-Z0-9_.:/-]*$/.test(value) ? value : undefined;

export function teacherContext(input) {
  const surface = input?.surface;
  if (!Object.hasOwn(routes, surface) && !Object.hasOwn(portfolioTeacherRoutes, surface)) return null;
  const result = {surface, state:states.includes(input.state) ? input.state : 'entry'};
  for (const [key, max] of Object.entries(fields)) {
    const value = token(input[key], max);
    if (value) result[key] = value;
  }
  return result;
}

export function reproduction(context) {
  if (!context) return null;
  const {surface, unit, concept, step, detail} = context;
  const portfolio = Object.hasOwn(portfolioTeacherRoutes, surface) ? portfolioTeacherRoutes[surface] : null;
  const path = portfolio?.path ?? (Object.hasOwn(routes, surface) ? routes[surface] : null);
  if (!path) return null;
  const url = new URL(path, host);
  if (portfolio?.modes?.includes(unit)) url.searchParams.set('review-mode', unit);
  if (surface === 'practice' && unit) url.hash = unit;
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
    const registered = context && Object.hasOwn(portfolioTeacherRoutes, context.surface)
      ? portfolioTeacherRoutes[context.surface] : null;
    if (context && (!registered || registered.appId === record.appId)) {
      return {comment:raw.slice(end + 1), context, url:reproduction(context)};
    }
  } catch {}
  return {comment:raw};
}
