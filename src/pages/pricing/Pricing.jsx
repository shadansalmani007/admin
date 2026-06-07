import EntityListPage from "../../components/common/EntityListPage";
import { getResourceConfig } from "../../utils/resourceConfigs";

function Pricing() {
  return <EntityListPage config={getResourceConfig("pricing")} />;
}

export default Pricing;
