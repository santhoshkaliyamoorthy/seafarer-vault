import { useMemo, useState } from 'react';
import { ScrollView } from 'react-native';

import { toQualifications, toSeaServiceLog } from '@/src/data/mappers';
import { useAppData } from '@/src/data/useAppData';
import { todayIso } from '@/src/domain/expiry';
import { labelOf, DEPARTMENTS } from '@/src/domain/profile/options';
import {
  checkChiefMateFgEligibility,
  checkMasterFgEligibility,
  checkTankerDceEligibility,
  fromDayNumber,
  toDayNumber,
  type EligibilityResult,
  type SeaServiceLog,
} from '@/src/domain/seatime/seaTimeEngine';
import { estimateEligibilityDate } from '@/src/domain/seatime/analysis';
import { isRealDate } from '@/src/data/repositories/documentsRepo';
import { Choices, Field } from '@/src/ui/form';
import { Badge, Card, EligibilityCard, Screen, Skeleton, styles, Text } from '@/src/ui/components';

const VERIFIED_DEPARTMENTS = new Set(['DECK']);

export default function CareerScreen() {
  const { data, loading } = useAppData();
  const asOf = todayIso();
  const dept = data.profile?.department ?? null;

  const [plan, setPlan] = useState({ start: '', months: '6', rank: 'CHIEF_OFFICER' });

  const view = useMemo(() => {
    const q = toQualifications(data.documents);
    const logs = data.service.filter((s) => s.sign_on <= asOf).map((s) => toSeaServiceLog(s, asOf));
    const opts = { asOf, method: data.settings.durationMethod };
    const cards: { title: string; result: EligibilityResult }[] = [];
    let estimate: { date: string | null; withPlan: string | null } | null = null;
    if (dept === 'DECK') {
      const holdsCm = q.cocs.some((c) => c.grade === 'CHIEF_MATE_FG');
      const holds2m = q.cocs.some((c) => c.grade === 'SECOND_MATE_FG');
      const fn = holdsCm ? checkMasterFgEligibility : holds2m ? checkChiefMateFgEligibility : null;
      if (fn) {
        const result = fn(q, logs, opts);
        cards.push({ title: holdsCm ? 'Master (FG), ships 3000 GT or more' : 'Chief Mate (FG), ships 3000 GT or more', result });
        const check = (l: SeaServiceLog[], d: string) => fn(q, l, { ...opts, asOf: d });
        const ongoing = data.service.filter((s) => s.sign_on <= asOf && (s.sign_off === null || s.sign_off > asOf)).map((s) => ({ id: s.id, expectedSignOff: s.sign_off ?? s.expected_sign_off }));
        const horizon = fromDayNumber(toDayNumber(asOf) + 365 * 6);
        const base = logs;
        const date = result.eligible ? asOf : estimateEligibilityDate(base, ongoing, [], asOf, horizon, check);
        let withPlan: string | null = null;
        const months = Number(plan.months);
        if (!result.eligible && isRealDate(plan.start) && months > 0) {
          const end = fromDayNumber(toDayNumber(plan.start) + Math.round(months * 30.44) - 1);
          const planned: SeaServiceLog = { id: 'plan', signOn: plan.start, signOff: end, rank: plan.rank as SeaServiceLog['rank'], vesselType: 'BULK_CARRIER', grossTonnage: 40_000, isDgsVerified: true };
          withPlan = estimateEligibilityDate(base, ongoing, [planned], asOf, horizon, check);
        }
        estimate = { date, withPlan };
      }
    }
    if (logs.some((l) => /TANKER/.test(l.vesselType))) {
      cards.push({ title: 'Advanced tanker DCE: Oil', result: checkTankerDceEligibility('OIL', q, logs, opts) });
      cards.push({ title: 'Advanced tanker DCE: Chemical', result: checkTankerDceEligibility('CHEMICAL', q, logs, opts) });
    }
    return { cards, holdsDeckCoc: q.cocs.length > 0, estimate };
  }, [data, asOf, dept, plan]);

  if (loading) return <Skeleton />;

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Card>
          <Text muted variant="caption">
            Advisory only. Results are based on the MS (STCW for Seafarers) Rules 2014 as checked on 4 Dec 2026 and must be confirmed by
            your issuing administration. Not approved by or affiliated with DG Shipping or IMO.
          </Text>
        </Card>

        {dept && !VERIFIED_DEPARTMENTS.has(dept) ? (
          <Card title={`${labelOf(DEPARTMENTS, dept)} pathway`} right={<Badge label="Verification required" tone="warn" />}>
            <Text>
              The rules for this pathway have not yet been checked against official DG Shipping sources, so SeafarerVault can't give an
              eligibility result yet.
            </Text>
          </Card>
        ) : null}

        {dept === 'DECK' && !view.holdsDeckCoc ? (
          <Card title="Next CoC" right={<Badge label="Verification required" tone="warn" />}>
            <Text>
              Add your Second Mate or Chief Mate CoC to the vault to see your next step. The Deck Cadet to Second Mate rules have not yet
              been verified.
            </Text>
          </Card>
        ) : null}

        {!dept ? (
          <Card title="Set your department">
            <Text>Choose your department in Settings, under Profile, to see the pathway that applies to you.</Text>
          </Card>
        ) : null}

        {view.estimate ? (
          <Card title="Estimated eligibility date" right={<Badge label="Estimate" tone="info" />}>
            <Text variant="title">
              {view.estimate.date ?? 'Not reached with current contracts'}
            </Text>
            <Text muted variant="caption">
              Assumes ongoing contracts continue to their expected sign-off (or today if none is set) and that the sea-time checks above are
              the only ones left. Exams, courses and the CoC application are not included.
            </Text>
            <Text style={{ fontWeight: '700' }}>Plan a next contract</Text>
            <Field label="Next contract starts" value={plan.start} onChangeText={(t) => setPlan((p) => ({ ...p, start: t.trim() }))} placeholder="YYYY-MM-DD" keyboardType="numbers-and-punctuation" />
            <Choices label="Length" options={['4', '6', '9', '12'].map((v) => ({ value: v, label: `${v} months` }))} value={plan.months} onChange={(v) => setPlan((p) => ({ ...p, months: v }))} />
            <Choices label="Rank" options={[{ value: 'CHIEF_OFFICER', label: 'Chief Officer' }, { value: 'SECOND_OFFICER', label: 'Second Officer' }]} value={plan.rank} onChange={(v) => setPlan((p) => ({ ...p, rank: v }))} />
            {isRealDate(plan.start) ? (
              <Text>
                With this contract (on a ship of 3000 GT or more): <Text style={{ fontWeight: '700' }}>{view.estimate.withPlan ?? 'still not reached'}</Text>
              </Text>
            ) : null}
          </Card>
        ) : null}

        {view.cards.map((c) => (
          <EligibilityCard key={c.title} title={c.title} result={c.result} />
        ))}
      </ScrollView>
    </Screen>
  );
}
