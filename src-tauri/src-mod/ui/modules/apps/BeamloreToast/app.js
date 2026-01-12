angular.module('beamng.apps').directive('beamloreToast', [function () {
  return {
    templateUrl: '/ui/modules/apps/BeamloreToast/app.html',
    replace: true,
    restrict: 'EA',
    scope: true,
    controller: ['$scope', '$timeout', function ($scope, $timeout) {
      $scope.visible = false;
      $scope.title = '';
      $scope.message = '';
      $scope.icon = '';
      $scope.toastType = 'info';

      var hideTimer = null;
      var icons = {
        success: '\u2713',
        error: '\u2717',
        warning: '\u26A0',
        info: '\u2139'
      };

      $scope.$on('BeamloreToast', function (event, data) {
        if (hideTimer) {
          $timeout.cancel(hideTimer);
        }

        $scope.title = data.title || 'Beamlore';
        $scope.message = data.message || '';
        $scope.toastType = data.icon || 'info';
        $scope.icon = icons[data.icon] || icons.info;
        $scope.visible = true;

        var duration = data.duration || 4000;
        hideTimer = $timeout(function () {
          $scope.visible = false;
        }, duration);
      });

      $scope.$on('$destroy', function () {
        if (hideTimer) {
          $timeout.cancel(hideTimer);
        }
      });
    }]
  };
}]);
