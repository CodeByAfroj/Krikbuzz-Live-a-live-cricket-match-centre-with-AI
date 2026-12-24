import { MatchService } from "./match.service.js";
import ApiResponse from "../../../shared/utils/ApiResponse.utils.js"
import { getDemoMatchSummary } from "../../live/live.service.js";


export default class MatchController {
    constructor() {
        this.matchService = new MatchService();
    }

    // Get all matches with optional filters - title, city, country, venue, matchType, status, matchNumber and Result
    getAllMatches = async (req, res) => {
        const matches = await this.matchService.getMatches(req.query);
        const demoMatch = await getDemoMatchSummary();
        const statusFilter = req.query.status?.toUpperCase();
        const includeDemo = !statusFilter || statusFilter === "LIVE";
        const combined = includeDemo ? [demoMatch, ...matches] : matches;
        return ApiResponse(res, 200, "Matches fetched successfully", combined)
    }

    // Get match by matchId
    getMatchById = async (req, res) => {
        const { id } = req.params;
        if (id === "demo") {
            const demoMatch = await getDemoMatchSummary();
            return ApiResponse(res, 200, "Match fetched successfully", demoMatch);
        }
        const match = await this.matchService.getMatchById(id);
        return ApiResponse(res, 200, "Match fetched successfully", match)
    }

    // Get all matches for a given seriesId
    getMatchesBySeriesId = async (req, res) => {
        const { seriesId } = req.params;
        const matches = await this.matchService.getMatchesBySeriesId(seriesId)
        return ApiResponse(res, 200, "Matches fetched successfully", matches)
    }
}