import EntityDetailsPage from "../../components/common/EntityDetailsPage";
import { getResourceConfig } from "../../utils/resourceConfigs";

function PricingDetails() {
  return <EntityDetailsPage config={getResourceConfig("pricing")} />;
}

export default PricingDetails;
