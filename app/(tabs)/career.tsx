import { useMemo } from 'react';
import { ScrollView } from 'react-native';

import { toQualifications, toSeaServiceLog } from '@/src/data/mappers';
import { useAppData } from '@/src/data/useAppData';
import { todayIso } from '@/src/domain/expiry';
import { labelOf, DEPARTMENTS } from '@/src/domain/profile/options';
import {
  checkChiefMateFgEligibility,
  checkMasterFgEligibility,
  checkTankerDceEligibility,
  type EligibilityResult,
} from '@/src/domain/seatime/seaTimeEngine';
import { Badge, Card, EligibilityCard, Screen, Skeleton, styles, Text } from '@/src/ui/components';

const VERIFIED_DEPARTMENTS = new Set(['DECK']);

export default function CareerScreen() {
  const { data, loading } = useAppData();
  const asOf = todayIso();
  const dept = data.profile?.department ?? null;

  const view = useMemo(() => {
    const q = toQualifications(data.documents);
    const logs = data.service.filter((s) => s.sign_on <= asOf).map((s) => toSeaServiceLog(s, asOf));
    const opts = { asOf, method: data.settings.durationMethod };
    const cards: { title: string; result: EligibilityResult }[] = [];
    if (dept === 'DECK') {
      const holdsCm = q.cocs.some((c) => c.grade === 'CHIEF_MATE_FG');
      const holds2m = q.cocs.some((c) => c.grade === 'SECOND_MATE_FG');
      if (holdsCm) cards.push({ title: 'Master (FG), ships 3000 GT or more', result: checkMasterFgEligibility(q, logs, opts) });
      else if (holds2m) cards.push({ title: 'Chief Mate (FG), ships 3000 GT or more', result: checkChiefMateFgEligibility(q, logs, opts) });
    }
    if (logs.some((l) => /TANKER/.test(l.vesselType))) {
      cards.push({ title: 'Advanced tanker DCE: Oil', result: checkTankerDceEligibility('OIL', q, logs, opts) });
      cards.push({ title: 'Advanced tanker DCE: Chemical', result: checkTankerDceEligibility('CHEMICAL', q, logs, opts) });
    }
    return { cards, holdsDeckCoc: q.cocs.length > 0 };
  }, [data, asOf, dept]);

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

        {view.cards.map((c) => (
          <EligibilityCard key={c.title} title={c.title} result={c.result} />
        ))}
      </ScrollView>
    </Screen>
  );
}
