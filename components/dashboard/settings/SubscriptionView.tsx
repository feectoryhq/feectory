import type { BillingView } from "@/libs/billing/display";
import BillingPanel from "../billing/BillingPanel";
import SettingsFrame from "./SettingsFrame";

export default function SubscriptionView({ billing }: { billing: BillingView }) {
  return (
    <SettingsFrame section="billing">
      <BillingPanel billing={billing} />
    </SettingsFrame>
  );
}
