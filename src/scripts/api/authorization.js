export class UserAccount {
    tokenClient;
    accessToken;

    constructor(clientId) {
        this.tokenClient = this.getTokenClient(clientId);
    }

    getTokenClient(clientId) {
        return google.accounts.oauth2.initTokenClient({
            client_id: clientId,
            scope: 'https://www.googleapis.com/auth/youtube \
                    https://www.googleapis.com/auth/youtube.readonly',
            callback: (tokenResponse) => {
                this.accessToken = tokenResponse.access_token;
                // Permanently disable the button to sign in
                $('#signInBtn').attr('disabled', 'true');
                unblockPage();
            },
        });
    }

    requestAndSetAccessToken() {
        blockPage();
        this.tokenClient.requestAccessToken();
    }
}

