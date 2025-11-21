import { UserAccount } from "./api/authorization.js";
import { PlaylistApi } from "./api/api.js"; 
import { PlaylistModel } from "./api/playlistModel.js";

class PlaylistOrganizer {
    // Replace the client ID with your own client ID
    clientId = 'SET-YOUR-CLIENT-ID.apps.googleusercontent.com'

    userAccount;
    playlistApi;
    playlistModel;

    initEntities() {
        this.userAccount = new UserAccount(this.clientId);
        this.playlistApi = new PlaylistApi();
        this.playlistModel = new PlaylistModel(this.playlistApi);
    }

    signIn() {
        this.userAccount.requestAndSetAccessToken();
    }

    loadPlaylists() {
        this.playlistApi.setAccessToken(this.userAccount.accessToken);
        this.playlistModel.loadPlaylists();
    }

    insertFolderBefore() {
        this.playlistModel.insertFolderAtRelativePosition(0);
    }

    insertFolderAfter() {
        this.playlistModel.insertFolderAtRelativePosition(1);
    }

    renameFolder() {
        this.playlistModel.renameFolder();
    }

    sortFolderBy(sortType, isDsc) {
        this.playlistModel.sortFolderBy(sortType, isDsc);
    }

    cut() {
        this.playlistModel.saveSelectedVideos();
    }

    insertSavedBefore() {
        this.playlistModel.insertSavedAtRelativePosition(0);
    }

    insertSavedAfter() {
        this.playlistModel.insertSavedAtRelativePosition(1);
    }

    sync() {
        this.playlistModel.sync();
    }
}

//#region UI Utilities

function unblockPage() {
    $('.loading').addClass('d-none');
}

function blockPage() {
    $('.loading').removeClass('d-none');
}

function initTooltips() {
    [...document.querySelectorAll('[data-bs-toggle="tooltip"]')].forEach(tooltipTriggerEl => new bootstrap.Tooltip(tooltipTriggerEl));
}

//#endregion

let playlistOrganizer =  new PlaylistOrganizer();
initTooltips();
window.playlistOrganizer = playlistOrganizer;
window.unblockPage = unblockPage;
window.blockPage = blockPage;
