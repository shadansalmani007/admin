import EntityListPage from "../../components/common/EntityListPage";
import { getResourceConfig } from "../../utils/resourceConfigs";

function Customers() {
  return <EntityListPage config={getResourceConfig("customers")} />;
}

export default Customers;
