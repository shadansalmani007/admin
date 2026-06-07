import EntityListPage from "../../components/common/EntityListPage";
import { getResourceConfig } from "../../utils/resourceConfigs";

function RoutesPage() {
  return <EntityListPage config={getResourceConfig("routes")} />;
}

export default RoutesPage;
