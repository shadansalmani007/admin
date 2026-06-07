import EntityDetailsPage from "../../components/common/EntityDetailsPage";
import { getResourceConfig } from "../../utils/resourceConfigs";

function SeatLayoutDetails() {
  return <EntityDetailsPage config={getResourceConfig("seatLayouts")} />;
}

export default SeatLayoutDetails;
