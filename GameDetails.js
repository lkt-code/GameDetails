
const axios = require("axios");
async function getIdGame(title) {
    try {
        const response = await axios.get(`https://api.gamalytic.com/steam-games/list?fields=name%2CsteamId%2CcapsuleUrl&unreleased=true&sort=followers&sort_mode=desc&title=${encodeURIComponent(title)}&limit=200`)
        if (response.status !== 200) {
            throw new Error(`Request failed with status code ${response.status}`);
        }
        const data = response.data;
        return data.result[0].steamId;


    } catch (error) {
        throw new Error(`Error fetching data: ${error.message}`);
    }
}
async function getGameDetails(steamId) {
    try {
        const response = await axios.get(`https://gamalytic.com/api/game-details/${steamId}`,
            {
                headers: {
                    "accept": "*/*",
                    "accept-language": "ar-DZ,ar;q=0.9,en-US;q=0.8,en;q=0.7",
                    "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
                }
            }
        );
   
        if (response.status !== 200) {
            throw new Error(`Request failed with status code ${response.status}`);
        }
        const data = response.data;
       return data;
    } catch (error) {

        console.log("Status:", error.response?.status);
        console.log("URL:", error.config?.url);
        console.log("Response:", error.response?.data);

        throw new Error(`Error fetching data: ${error.message}`);

    }
}
exports.getIdGame = getIdGame;
exports.getGameDetails = getGameDetails;
