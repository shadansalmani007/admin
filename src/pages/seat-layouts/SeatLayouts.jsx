import EntityListPage from "../../components/common/EntityListPage";
import { getResourceConfig } from "../../utils/resourceConfigs";

function SeatLayouts() {
  return <EntityListPage config={getResourceConfig("seatLayouts")} />;
}

export default SeatLayouts;
