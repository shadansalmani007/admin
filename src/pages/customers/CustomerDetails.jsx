import EntityDetailsPage from "../../components/common/EntityDetailsPage";
import { getResourceConfig } from "../../utils/resourceConfigs";

function CustomerDetails() {
  return <EntityDetailsPage config={getResourceConfig("customers")} />;
}

export default CustomerDetails;
