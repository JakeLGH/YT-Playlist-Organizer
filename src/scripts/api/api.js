export class PlaylistApi {
    accessToken;
    maxPlaylistsResults = 10;
    maxPlaylistItemsResults = 50;

    setAccessToken(accessToken) {
        this.accessToken = accessToken;
    }

    sendRequest(type, apiCall, responseCallback, requestData) {
        if (!this.accessToken) {
            responseCallback(null);
            return;
        }

        const xhr = new XMLHttpRequest();
        xhr.open(type, 'https://www.googleapis.com/youtube/v3/' + apiCall);
        xhr.setRequestHeader('Authorization', 'Bearer ' + this.accessToken);
        xhr.setRequestHeader('Content-Type', 'application/json');

        xhr.onreadystatechange = () => {
            if (xhr.readyState === 4) {
                responseCallback(xhr.response);
            }
        };

        if (requestData) {
            xhr.send(JSON.stringify(requestData));
        }
        else {
            xhr.send();
        }
    }

    sendGetRequest(apiCall, setFromRequestDataCallback) {
        this.sendRequest('GET', apiCall, setFromRequestDataCallback)
    }

    listPlaylists(pageToken, playlistsCallback) {
        const partProperties = [
            'id',
            'snippet',
            'contentDetails',
        ].join('%2C');
        let apiCall = `playlists?part=${partProperties}&mine=true&maxResults=${this.maxPlaylistsResults}`;
        if (pageToken) {
            apiCall += `&pageToken=${pageToken}`;
        }
        this.sendGetRequest(apiCall, playlistsCallback);
    }

    listPlaylist(playlistId, pageToken, playlistCallback) {
        const partProperties = [
            'id',
            'snippet',
            'contentDetails',
            'status'
        ].join('%2C');
        let apiCall = `playlistItems?playlistId=${playlistId}&part=${partProperties}&maxResults=${this.maxPlaylistItemsResults}`;
        if (pageToken) {
            apiCall += `&pageToken=${pageToken}`;
        }
        this.sendGetRequest(apiCall, playlistCallback);
    }

    sendPutRequest(apiCall, setFromRequestDataCallback, requestBody) {

        this.sendRequest('PUT', apiCall, setFromRequestDataCallback, requestBody)
    }

    syncPlaylist(swapData, swapCompleteCallback) {
        this.sendPutRequest(`playlistItems?part=snippet`, swapCompleteCallback, swapData)
    }
}

