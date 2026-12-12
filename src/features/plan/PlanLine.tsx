import type { JSX } from 'react';
import { Link } from 'react-router';
import { YEAR_WEEKS } from '../../engines/plan/yearPlan';
import { useNow } from '../../lib/useNow';
import { paceText, usePlanMessages } from './messages';
import { usePlan } from './planData';
import './plan.css';

/** One line, "Week 9 of the year plan · 2 days ahead", linking to /plan. Nothing after the year. */
export function PlanLine(): JSX.Element | null {
  const t = usePlanMessages();
  const now = useNow(60_000);
  const plan = usePlan(now);
  if (!plan || plan.state.week > YEAR_WEEKS) {
    return null;
  }
  return (
    <Link className="plan-line small" to="/plan">
      {t.learnLine(plan.state.week, paceText(t, plan.state.daysAhead))}
    </Link>
  );
}
