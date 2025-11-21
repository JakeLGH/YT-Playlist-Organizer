export class PlaylistModel {

    playlistApi

    playlists
    playlist
    playlistItemIds
    playlistFolderId
    savedPlaylistItemIds

    idBase
    idIncrementor

    constructor(playlistApi) {
        this.playlistApi = playlistApi;
        this.idBase = moment().valueOf();
        this.idIncrementor = 0;
    }

    getNewId() {
        return `${this.idBase}-${this.idIncrementor++}`;
    }

    //#region PLAYLISTS

    loadPlaylists() {
        blockPage();
        this.playlists = [];
        this.playlistApi.listPlaylists(null, this.playlistsCallback.bind(this));
    }

    playlistsCallback(playlistsData) {
        // Permanently disable the button to load playlists
        $('#loadPlaylistsBtn').attr('disabled', 'true');

        if (!playlistsData) {
            // Use dummy data
            $('#signInBtn').attr('disabled', 'true');
            playlistsData = this.getPlaylistsDummyData();
        }

        playlistsData = JSON.parse(playlistsData);
        this.playlists.push(...playlistsData.items);

        if (playlistsData.nextPageToken && playlistsData.items.length === this.playlistApi.maxPlaylistsResults) {
            // Continue loading data if needed.
            this.playlistApi.listPlaylists(playlistsData.nextPageToken, this.playlistsCallback.bind(this));
        }
        else {
            // Update the UI and begin loading the playlist
            $('#playlistsListGrp').empty();

            this.playlists.forEach((playlist, i) => {
                const buttonHtml = '<button type="button" ' + 
                    `onclick="playlistOrganizer.playlistModel.selectPlaylist(${i})" `+ 
                    'class="list-group-item list-group-item-action">';
                $('#playlistsListGrp').append(
                    $(buttonHtml)
                        .append($('<div class="row">')
                            .append($('<div class=col-4>').text(`${playlist.snippet.title} (${playlist.contentDetails.itemCount} Items)`))
                            .append($('<div class=col-4>').text(playlist.snippet.description))
                        )
                )
            })

            unblockPage();
        }
    }

    //#endregion

    //#region PLAYLIST ITEMS

    selectPlaylist(playlistIndex) {

        $('#playlistsListGrp').children().each((i, playlistBtn) => {
            if (playlistIndex === i) {
                playlistBtn.classList.add('active');
                this.playlist = this.playlists[playlistIndex];
            }
            else {
                playlistBtn.classList.remove('active');
            }
        });

        if (!this.playlist.organizedPlaylistData) {
            blockPage();

            // Load the playlist items for the first time
            this.playlist.organizedPlaylistData ||= {
                playlistItemsData: []
            }
            if (this.playlist.id === 'example_id') {
                this.playlistItemsCallback(this.getPlaylistItemsDummyData());
            }
            else {
                this.playlistApi.listPlaylist(this.playlist.id, null, this.playlistItemsCallback.bind(this));
            }
        }
        else {
            this.setPlaylistItemsElements();
        }
    }

    playlistItemsCallback(playlistItemsData) {
        playlistItemsData = JSON.parse(playlistItemsData);
        this.playlist.organizedPlaylistData.playlistItemsData.push(...playlistItemsData.items.map(rawPlaylistItem => {
            const title = rawPlaylistItem.snippet.title;
            return {
                // Needed for processing
                videoId: rawPlaylistItem.contentDetails.videoId,
                videoTitle: rawPlaylistItem.snippet.title,
                videoOwnerChannelTitle: rawPlaylistItem.snippet.videoOwnerChannelTitle ?? title,
                datetimePublished: rawPlaylistItem.contentDetails.videoPublishedAt,
                originalPosition: rawPlaylistItem.snippet.position,
                privacyStatus: rawPlaylistItem.status.privacyStatus,

                // Needed for syncing
                id: rawPlaylistItem.id,
                snippetPlaylistId: rawPlaylistItem.snippet.playlistId,
                snippetResourceId: rawPlaylistItem.snippet.resourceId
            }
        }));

        if (playlistItemsData.nextPageToken && playlistItemsData.items.length === this.playlistApi.maxPlaylistItemsResults) {
            // Continue loading data if needed.
            this.playlistApi.listPlaylist(this.playlist.id, playlistItemsData.nextPageToken, this.playlistItemsCallback.bind(this));
        }
        else {
            this.setPlaylistItemsElements();

            unblockPage();
        }
    }

    setPlaylistItemsElements() {
        // Set the playlist folders
        this.setPlaylistFolders();

        // Update the UI and begin loading the playlist
        $('#rawPlaylistGrp').empty();

        this.playlist.organizedPlaylistData.playlistItemsData.forEach((playlistItem, i) => {
            const itemCss = this.getPrivacyStatusCss(playlistItem.privacyStatus, true);
            const buttonHtml = '<button type="button" ' + 
                `onclick="playlistOrganizer.playlistModel.selectPlaylistItem(${i})" `+ 
                `class="list-group-item ${itemCss} list-group-item-action">`;
            const datePublished = playlistItem.datetimePublished ? moment(playlistItem.datetimePublished).format('YYYY-MM-DD') : playlistItem.videoTitle;

            $('#rawPlaylistGrp').append(
                $(buttonHtml)
                    .append($('<div class="row">')
                        .append($('<div class=col-3>').text(playlistItem.videoOwnerChannelTitle))
                        .append($('<div class=col-7>').text(playlistItem.videoTitle))
                        .append($('<div class=col-2>').text(datePublished))
                    )
            )
        });
    }

    getPrivacyStatusCss(privacyStatus, isDefault) {
        if (privacyStatus === 'public') {
            if (isDefault) {
                return '';
            }
            else {
                return 'list-group-item-primary'
            }
        }
        else if (privacyStatus === 'unlisted') {
            return 'list-group-item-dark'
        }
        else {
            return 'list-group-item-secondary'
        }
    }

    selectPlaylistItem(playlistItemIndex) {

    }

    //#endregion

    //#region PLAYLIST ITEM ORGANIZATION

    setPlaylistFolders() {
        
        if (!this.playlist.organizedPlaylistData.playlistFolder) {
            // Initialize the playlist folder system
            this.playlist.organizedPlaylistData.sortType = 'Manual';
            this.playlist.organizedPlaylistData.playlistFolderName = 'main';
            this.playlist.organizedPlaylistData.playlistFolderId = this.getNewId();
            this.playlist.organizedPlaylistData.playlistFolder = this.playlist.organizedPlaylistData.playlistItemsData.slice();
        }

        // Reset the UI elements
        $('#organizedPlaylistGrp').empty();
        this.playlistItemIds = [];
        this.updateNumSelected();
        $('.organizerButtons > button').attr('disabled', 'true');
        this.playlist.organizedPlaylistData.playlistFolder.forEach((playlistItem) => {
            $('#organizedPlaylistGrp').append(this.getPlaylistFolderElement(playlistItem));
        });
    }

    getPlaylistFolderElement(playlistItem) {
        if (playlistItem.playlistFolder) {
            // Return a folder element recursively containing its items
            const folderElementId = `playlistFolder-${playlistItem.playlistFolderId}`
            const buttonHtml = '<button type="button" ' + 
                `onclick="event.stopPropagation(); playlistOrganizer.playlistModel.selectPlaylistFolder('${playlistItem.playlistFolderId}');"` + 
                `data-bs-toggle="collapse" data-bs-target="#${folderElementId}" aria-expanded="false" aria-controls="${folderElementId}" `+ 
                `class="organizedPlaylistItem list-group-item list-group-item-warning list-group-item-action">`;
            const buttonElement = $(buttonHtml);
            buttonElement.append($('<div class="row">').append($('<div class="col">').text(playlistItem.playlistFolderName)));
            
            const collapseElement = $(`<div class="collapse" id="${folderElementId}">`);
            playlistItem.playlistFolder.forEach((innerPlaylistItem) => {
                collapseElement.append(this.getPlaylistFolderElement(innerPlaylistItem))
            });
            if (!playlistItem.playlistFolder.length) {
                collapseElement.append($('<div class="row">').append($('<div class="col">').text('This folder has no items')));
            }
            buttonElement.append(collapseElement);

            return buttonElement;
        }

        const itemCss = this.getPrivacyStatusCss(playlistItem.privacyStatus);
        const buttonHtml = '<button type="button" ' + 
            `onclick="event.stopPropagation(); playlistOrganizer.playlistModel.selectPlaylistFolderItem('${playlistItem.videoId}');" `+ 
            // Adding a useless collapse makes event.stopPropagation function.
            `data-bs-toggle="collapse" data-bs-target="#not-a-real-id" `+ 
            `class="organizedPlaylistItem list-group-item ${itemCss} list-group-item-action"` + 
            `id="${playlistItem.videoId}">`;
        const datePublished = playlistItem.datetimePublished ? moment(playlistItem.datetimePublished).format('YYYY-MM-DD') : playlistItem.videoTitle;

        return $(buttonHtml)
            .append($('<div class="row">')
                .append($('<div class=col-3>').text(playlistItem.videoOwnerChannelTitle))
                .append($('<div class=col-7>').text(playlistItem.videoTitle))
                .append($('<div class=col-2>').text(datePublished))
            );
    }

    selectPlaylistFolder(playlistFolderId) {
        // Select the playlistItem
        $(`.organizedPlaylistItem`).removeClass('active');
        $(`#playlistFolder-${playlistFolderId}`).addClass('active');
        $('.organizerButtons > button').removeAttr('disabled');
        $('.organizerButtons > button.item-only').attr('disabled', true);

        this.playlistItemIds = [playlistFolderId];
        this.playlistFolderId = playlistFolderId;

        const { playlistItem } = this.getPlaylistItemFolderData(playlistFolderId);

        const displayedSortType = playlistItem.sortType.replace('/', ' (ASC)').replace('\\', ' (DSC)');
        $('#folderSortTypeBtn').text(displayedSortType);

        this.updateNumSelected();
    }

    selectPlaylistFolderItem(playlistItemId) {

        const canSelectMultipleFiles = $('#numSelectedBtn').attr('aria-pressed') === 'true';
        
        if (!canSelectMultipleFiles) {
            // Deselect other playlistItems
            $(`.organizedPlaylistItem`).removeClass('active');
            this.playlistItemIds = [playlistItemId];
        }
        else {
            if (this.playlistItemIds.some(currentPlaylistItemId => currentPlaylistItemId === this.playlistFolderId)) {
                this.playlistItemIds = [];
            }
            if (this.playlistItemIds.every(currentPlaylistItemId => currentPlaylistItemId !== playlistItemId)) {
                this.playlistItemIds.push(playlistItemId);
            }
        }
        
        // Select the playlistItem
        $(`#${playlistItemId}.organizedPlaylistItem`).addClass('active');
        $('.organizerButtons > button.folder-only').attr('disabled', true);
        $('.organizerButtons > button.item-compatible').removeAttr('disabled');

        this.updateNumSelected();
    }

    updateNumSelected() {
        $('#numSelectedBtn').text(`${this.playlistItemIds.length} Selected`);
    }

    getPlaylistItemFolderData(playlistItemId, playlistFolder = this.playlist.organizedPlaylistData.playlistFolder) {

        for (let i = 0; i < playlistFolder.length; i++) {
            const playlistItem = playlistFolder[i];
            
            if (playlistItem.videoId === playlistItemId) {
                return { 
                    playlistItem,
                    playlistItemIndex: i,
                    playlistFolder,
                };
            }
            if (playlistItem.playlistFolderId === playlistItemId) {
                if ($(`#playlistFolder-${playlistItem.playlistFolderId}`).hasClass('show')) {
                    // Return the inside of the folder
                    return {
                        playlistItem,
                        playlistItemIndex: -1,
                        playlistFolder: playlistItem.playlistFolder,
                    }
                }
                else {
                    // Return the parent folder
                    return {
                        playlistItem,
                        playlistItemIndex: i,
                        playlistFolder,
                    }
                }
            }

            if (playlistItem.playlistFolder) {
                const folderResult = this.getPlaylistItemFolderData(playlistItemId, playlistItem.playlistFolder);
                if (folderResult?.playlistItem.videoId === playlistItemId || folderResult?.playlistItem.playlistFolderId === playlistItemId) {
                    return folderResult;
                }
            }
        }
    }

    insertFolderAtRelativePosition(relativeIndex) {
        const { playlistFolder, playlistItemIndex } = this.getPlaylistItemFolderData(this.playlistItemIds[0]);

        playlistFolder.splice(Math.max(0, playlistItemIndex + relativeIndex), 0, {
            sortType: 'Manual',
            playlistFolderName: this.getNewFolderName(document.getElementById('renameField').value || 'New Folder', playlistFolder),
            playlistFolderId: this.getNewId(),
            playlistFolder: []
        });

        this.setPlaylistFolders();
    }

    getNewFolderName(attemptedNewName, playlistFolder) {

        const playlistFolderNames = [];
        playlistFolder.forEach((playlistItem) => {
            if (playlistItem.playlistFolderName) {
                playlistFolderNames.push(playlistItem.playlistFolderName);
            }
        });

        let newFolderName = attemptedNewName;
        let nameIteration = 1;
        while (playlistFolderNames.some(existingName => existingName === newFolderName)) {
            newFolderName = `${attemptedNewName} (${nameIteration++})`;
        }

        return newFolderName;
    }

    renameFolder() {
        const inputFormValue = document.getElementById('renameField').value;
        if (inputFormValue) {
            const { playlistItem, playlistFolder } = this.getPlaylistItemFolderData(this.playlistItemIds[0]);

            const newFolderName = this.getNewFolderName(inputFormValue, playlistFolder);

            playlistItem.playlistFolderName = newFolderName;
        }

        this.setPlaylistFolders();
    }

    sortFolderBy(sortType, isDsc) {
        const { playlistItem } = this.getPlaylistItemFolderData(this.playlistItemIds[0]);
        
        if (sortType === 'Manual') {
            playlistItem.sortType = 'Manual';
        }
        else if (sortType) {
            playlistItem.sortType = sortType + (isDsc ? '\\' : '/');
        }
        if (!playlistItem.sortType || playlistItem.sortType === 'Manual') {
            // The folder is not sorted at all after inserting above or below a video
            return;
        }

        playlistItem.playlistFolder.sort((playlistItemA, playlistItemB) => {
            let sortPropA;
            let sortPropB;
            if (playlistItem.sortType.startsWith('Uploader')) {
                sortPropA = playlistItemA.videoOwnerChannelTitle;
                sortPropB = playlistItemB.videoOwnerChannelTitle;
            }
            else if (playlistItem.sortType.startsWith('Title')) {
                sortPropA = playlistItemA.videoTitle ?? playlistItemA.playlistFolderName;
                sortPropB = playlistItemB.videoTitle ?? playlistItemB.playlistFolderName;
            }
            else {
                // Sort by date
                sortPropA = playlistItemA.datetimePublished 
                sortPropB = playlistItemB.datetimePublished
            }

            if (!sortPropA) return -1;
            if (!sortPropB) return 1;
            if (playlistItem.sortType.includes('/')) {
                return sortPropA.localeCompare(sortPropB);
            }
            else {
                return sortPropB.localeCompare(sortPropA);
            }
        });

        if (sortType) {
            $('.dropdown-menu').removeClass('show');
            this.setPlaylistFolders();
        }
    }

    saveSelectedVideos() {
        this.savedPlaylistItemIds = this.playlistItemIds.slice();
        $('#numSavedBtn').text(`${this.savedPlaylistItemIds.length} Saved`);
    }

    insertSavedAtRelativePosition(relativeIndex) {
        if (!this.savedPlaylistItemIds?.length) {
            return;
        }

        // First insert IDs as a list of strings
        const { playlistItem, playlistFolder, playlistItemIndex } = this.getPlaylistItemFolderData(this.playlistItemIds[0]);
        playlistFolder.splice(Math.max(0, playlistItemIndex + relativeIndex), 0, ...this.savedPlaylistItemIds);

        // Now transfer the actual playlist items
        this.savedPlaylistItemIds.forEach((savedPlaylistItemId) => {
            const originalSavedPlaylistItem = this.getPlaylistItemFolderData(savedPlaylistItemId);
            
            const newItemPosition = playlistFolder.indexOf(savedPlaylistItemId);

            playlistFolder.splice(newItemPosition, 1, originalSavedPlaylistItem.playlistItem);
            originalSavedPlaylistItem.playlistFolder.splice(originalSavedPlaylistItem.playlistItemIndex, 1);
        });

        // Now sort all folders
        this.sortFolderBy();

        // Now reset the UI
        this.savedPlaylistItemIds = [];
        $('#numSavedBtn').text('0 Saved');
        this.setPlaylistFolders();
    }

    //#endregion

    //#region SYNCHRONIZATION

    sync() {
        const organizedFlatList = this.getFlatPlaylistFolder(this.playlist.organizedPlaylistData.playlistFolder);

        // Simulate all the required swaps and collate the required swap request data
        const dscPlaylistItemsData = this.playlist.organizedPlaylistData.playlistItemsData.slice();
        const dscSwaps = [];
        for (let i = organizedFlatList.length - 1; i >= 0; i--) {

            const organizedItem = organizedFlatList[i];
            const matchingIndex = dscPlaylistItemsData.findIndex((playlistItemData) => {
                return playlistItemData.id === organizedItem.id;
            });
            const matchingData = dscPlaylistItemsData[matchingIndex];

            if (i !== matchingIndex) {
                dscPlaylistItemsData.splice(matchingIndex, 1);
                dscPlaylistItemsData.splice(i, 0, matchingData);
                dscSwaps.push({
                    id: matchingData.id,
                    snippet: {
                        playlistId: matchingData.snippetPlaylistId,
                        resourceId: matchingData.snippetResourceId,
                        position: i
                    }
                });
            }
        }

        const ascPlaylistItemsData = this.playlist.organizedPlaylistData.playlistItemsData.slice();
        const ascSwaps = [];
        for (let i = 0; i < organizedFlatList.length; i++) {

            const organizedItem = organizedFlatList[i];
            const matchingIndex = ascPlaylistItemsData.findIndex((playlistItemData) => {
                return playlistItemData.id === organizedItem.id;
            });
            const matchingData = ascPlaylistItemsData[matchingIndex];

            if (i !== matchingIndex) {
                ascPlaylistItemsData.splice(matchingIndex, 1);
                ascPlaylistItemsData.splice(i, 0, matchingData);
                ascSwaps.push({
                    id: matchingData.id,
                    snippet: {
                        playlistId: matchingData.snippetPlaylistId,
                        resourceId: matchingData.snippetResourceId,
                        position: i
                    }
                });
            }
        }

        let bestSwaps = dscSwaps;
        if (ascSwaps.length < bestSwaps.length) {
            bestSwaps = ascSwaps;
        }
        if (!bestSwaps.length) {
            return;
        }

        blockPage();

        let swapIndex = 0;
        function swapCallback() {
            swapIndex++;
            if (bestSwaps[swapIndex]) {
                this.playlistApi.syncPlaylist(bestSwaps[swapIndex], swapCallback.bind(this));
            }
            else {
                location.reload();
            }
        }
        this.playlistApi.syncPlaylist(bestSwaps[swapIndex], swapCallback.bind(this));
    }

    getFlatPlaylistFolder(playlistFolder) {
        const organizedFlatList = [];
        playlistFolder.forEach((playlistItem) => {
            if (playlistItem.playlistFolder) {
                organizedFlatList.push(...this.getFlatPlaylistFolder(playlistItem.playlistFolder));
            }
            else {
                organizedFlatList.push(playlistItem);
            }
        });
        return organizedFlatList;
    }

    //#endregion

    //#region DUMMY DATA

    getPlaylistsDummyData() {

        return JSON.stringify({
            nextPageToken: "DUMMYTOKEN",
            items: [
                {
                    "kind": "youtube#playlist",
                    "id": "example_id",
                    "snippet": {
                        "title": "Example Playlist Title 1",
                        "description": "Example description 1.",
                    },
                    "contentDetails": {
                        "itemCount": 45
                    }
                },
                {
                    "kind": "youtube#playlist",
                    "id": "example_id",
                    "snippet": {
                        "title": "Example Playlist Title 2",
                        "description": "Example description 2.",
                    },
                    "contentDetails": {
                        "itemCount": 100
                    }
                },
            ]
        });
    }

    getPlaylistItemsDummyData() {
        return JSON.stringify({
            "kind": "youtube#playlistItemListResponse",
            "nextPageToken": "DUMMYNEXTPAGETOKEN",
            "items": [
                {
                    "kind": "youtube#playlistItem",
                    "id": "DUMMYPLAYLISTITEMID0",
                    "snippet": {
                        "publishedAt": "2021-12-20T05:55:15Z",
                        "title": "Example Video Title 1",
                        "description": "Example video description 1",
                        "playlistId": "DUMMYPLAYLISTID",
                        "position": 0,
                        "resourceId": {
                            "kind": "youtube#video",
                            "videoId": "DUMMYVIDEOID1"
                        },
                        "videoOwnerChannelTitle": "Example Video Owner Username 1",
                        "videoOwnerChannelId": "DUMMYVIDEOOWNERCHANNELID1"
                    },
                    "contentDetails": {
                        "videoId": "DUMMYVIDEOID1",
                        "videoPublishedAt": "2020-01-15T09:15:00Z"
                    },
                    "status": {
                        "privacyStatus": "public"
                    }
                },
                {
                    "kind": "youtube#playlistItem",
                    "id": "DUMMYPLAYLISTITEMID1",
                    "snippet": {
                        "publishedAt": "2021-10-11T20:30:45Z",
                        "title": "Private video",
                        "description": "This video is private.",
                        "playlistId": "DUMMYPLAYLISTID",
                        "thumbnails": {},
                        "position": 1,
                        "resourceId": {
                            "kind": "youtube#video",
                            "videoId": "DUMMYVIDEOID2"
                        }
                    },
                    "contentDetails": {
                        "videoId": "DUMMYVIDEOID2"
                    },
                    "status": {
                        "privacyStatus": "private"
                    }
                },
                {
                    "kind": "youtube#playlistItem",
                    "id": "DUMMYPLAYLISTITEMID2",
                    "snippet": {
                        "publishedAt": "2021-12-20T05:55:15Z",
                        "title": "Example Video Title 3",
                        "description": "Example video description 3",
                        "playlistId": "DUMMYPLAYLISTID",
                        "position": 2,
                        "resourceId": {
                            "kind": "youtube#video",
                            "videoId": "DUMMYVIDEOID3"
                        },
                        "videoOwnerChannelTitle": "Example Video Owner Username 2",
                        "videoOwnerChannelId": "DUMMYVIDEOOWNERCHANNELID2"
                    },
                    "contentDetails": {
                        "videoId": "DUMMYVIDEOID3",
                        "videoPublishedAt": "2020-01-16T09:15:00Z"
                    },
                    "status": {
                        "privacyStatus": "public"
                    }
                },
                {
                    "kind": "youtube#playlistItem",
                    "id": "DUMMYPLAYLISTITEMID3",
                    "snippet": {
                        "publishedAt": "2021-12-22T05:55:15Z",
                        "title": "Example Video Title 4",
                        "description": "Example video description 4",
                        "playlistId": "DUMMYPLAYLISTID",
                        "position": 3,
                        "resourceId": {
                            "kind": "youtube#video",
                            "videoId": "DUMMYVIDEOID4"
                        },
                        "videoOwnerChannelTitle": "Example Video Owner Username 1",
                        "videoOwnerChannelId": "DUMMYVIDEOOWNERCHANNELID1"
                    },
                    "contentDetails": {
                        "videoId": "DUMMYVIDEOID4",
                        "videoPublishedAt": "2020-01-12T09:15:00Z"
                    },
                    "status": {
                        "privacyStatus": "public"
                    }
                },
            ]
        })
    }

    //#endregion
}